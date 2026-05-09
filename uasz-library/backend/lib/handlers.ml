(* ============================================================
   HANDLERS.ML — Logique métier de chaque endpoint
   ============================================================ *)
open Models

(* ---------- CORS & helpers ---------- *)

let cors_headers =
  let origin =
    match Sys.getenv_opt "FRONTEND_ORIGIN" with
    | Some o -> o
    | None   -> "http://localhost:5173"
  in
  [ ("Access-Control-Allow-Origin",  origin)
  ; ("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
  ; ("Access-Control-Allow-Headers", "Content-Type, Authorization")
  ; ("Access-Control-Allow-Credentials", "true")
  ; ("Content-Type",                 "application/json") ]

let json_resp ?(status : Dream.status = `OK) body =
  Dream.respond ~status ~headers:cors_headers
    (Yojson.Safe.to_string body)

let get_str fields k =
  match List.assoc_opt k fields with
  | Some (`String s) -> String.trim s
  | _                -> ""

let get_bool fields k ~default =
  match List.assoc_opt k fields with
  | Some (`Bool b) -> b
  | _              -> default

(** Sécurise un nom de fichier (évite path traversal) *)
let safe_filename name =
  let base = Filename.basename name in
  (* Remplace les caractères dangereux *)
  let re = Str.regexp "[^a-zA-Z0-9._-]" in
  let clean = Str.global_replace re "_" base in
  if String.length clean = 0 then "fichier" else clean

(** Génère un nom unique avec timestamp *)
let unique_filename name =
  let ts   = Int64.to_string (Int64.of_float (Unix.time ())) in
  let safe = safe_filename name in
  ts ^ "_" ^ safe

(* ---------- Validation ---------- *)

let validate_username u =
  let len = String.length u in
  if len < 3 then Error "Nom d'utilisateur trop court (min. 3 caractères)"
  else if len > 50 then Error "Nom d'utilisateur trop long (max. 50 caractères)"
  else
    let re = Str.regexp "^[a-zA-Z0-9._-]+$" in
    if Str.string_match re u 0 then Ok u
    else Error "Nom d'utilisateur invalide (lettres, chiffres, . _ - uniquement)"

let validate_password p =
  let len = String.length p in
  if len < 8 then Error "Mot de passe trop court (min. 8 caractères)"
  else if len > 128 then Error "Mot de passe trop long"
  else Ok p

(* ======================================================
   AUTH HANDLERS
   ====================================================== *)

let handle_register request =
  let%lwt body = Dream.body request in
  match Yojson.Safe.from_string body with
  | `Assoc fields ->
    let username = get_str fields "username" in
    let password = get_str fields "password" in
    (match validate_username username, validate_password password with
     | Error e, _ | _, Error e ->
       json_resp ~status:`Bad_Request (response_error e)
     | Ok _, Ok _ ->
       (* Bloquer la création de compte admin via API *)
       if String.lowercase_ascii username = "admin" then
         json_resp ~status:`Forbidden
           (response_error "Ce nom d'utilisateur est réservé")
       else begin
         let hashed_pw = Auth.hash_password password in
         let db   = Db.get_db () in
         let stmt = Sqlite3.prepare db
           "INSERT INTO users (username, password, role) VALUES (?, ?, 'user')" in
         Sqlite3.bind_text stmt 1 username  |> ignore;
         Sqlite3.bind_text stmt 2 hashed_pw |> ignore;
         let rc     = Sqlite3.step stmt in
         let new_id = Int64.to_int (Sqlite3.last_insert_rowid db) in
         Sqlite3.finalize stmt |> ignore;
         Sqlite3.db_close db   |> ignore;
         (match rc with
          | Sqlite3.Rc.DONE ->
            let token = Auth.make_token new_id username "user" in
            let u     = { id = new_id; username; role = "user"; created_at = "" } in
            json_resp (response_ok (`Assoc [
              ("token", jstr token);
              ("user",  user_to_json u) ]))
          | _ ->
            json_resp ~status:`Conflict
              (response_error "Ce nom d'utilisateur est déjà pris"))
       end)
  | exception _ ->
    json_resp ~status:`Bad_Request (response_error "Corps JSON invalide")
  | _ ->
    json_resp ~status:`Bad_Request (response_error "Format JSON inattendu")

let handle_login request =
  let%lwt body = Dream.body request in
  match Yojson.Safe.from_string body with
  | `Assoc fields ->
    let username = get_str fields "username" in
    let password = get_str fields "password" in
    if username = "" || password = "" then
      json_resp ~status:`Bad_Request
        (response_error "Identifiants requis")
    else begin
      let db   = Db.get_db () in
      let stmt = Sqlite3.prepare db
        "SELECT id, password, role, created_at FROM users WHERE username = ?" in
      Sqlite3.bind_text stmt 1 username |> ignore;
      let found = ref None in
      (match Sqlite3.step stmt with
       | Sqlite3.Rc.ROW ->
         let id         = Sqlite3.column_int  stmt 0 in
         let stored_pw  = Sqlite3.column_text stmt 1 in
         let role       = Sqlite3.column_text stmt 2 in
         let created_at = Sqlite3.column_text stmt 3 in
         if Auth.verify_password password stored_pw then
           found := Some { id; username; role; created_at }
       | _ -> ());
      Sqlite3.finalize stmt |> ignore;
      Sqlite3.db_close db   |> ignore;
      match !found with
      | None ->
        (* Message générique pour ne pas révéler si l'utilisateur existe *)
        json_resp ~status:`Unauthorized
          (response_error "Identifiants incorrects")
      | Some u ->
        let token = Auth.make_token u.id u.username u.role in
        json_resp (response_ok (`Assoc [
          ("token", jstr token);
          ("user",  user_to_json u) ]))
    end
  | exception _ ->
    json_resp ~status:`Bad_Request (response_error "Corps JSON invalide")
  | _ ->
    json_resp ~status:`Bad_Request (response_error "Format JSON inattendu")

let handle_me request =
  Auth.require_auth request (fun uid uname role ->
    let db   = Db.get_db () in
    let stmt = Sqlite3.prepare db
      "SELECT created_at FROM users WHERE id = ?" in
    Sqlite3.bind_int stmt 1 (int_of_string uid) |> ignore;
    let created_at = ref "" in
    (match Sqlite3.step stmt with
     | Sqlite3.Rc.ROW -> created_at := Sqlite3.column_text stmt 0
     | _ -> ());
    Sqlite3.finalize stmt |> ignore;
    Sqlite3.db_close db   |> ignore;
    let u = { id = int_of_string uid; username = uname;
              role; created_at = !created_at } in
    json_resp (response_ok (user_to_json u)))

(* ======================================================
   DOCUMENT HANDLERS
   ====================================================== *)

let ensure_upload_dir () =
  if not (Sys.file_exists "uploads") then Unix.mkdir "uploads" 0o755

let doc_select_sql ?(where = "") ?(order = "ORDER BY d.created_at DESC") () =
  Printf.sprintf
    {|SELECT d.id, d.title, d.description, d.category, d.filename,
             d.owner_id, d.is_public, d.created_at, u.username
      FROM documents d
      JOIN users u ON d.owner_id = u.id
      %s %s|} where order

let row_to_document stmt =
  { id          = Sqlite3.column_int  stmt 0
  ; title       = Sqlite3.column_text stmt 1
  ; description = Sqlite3.column_text stmt 2
  ; category    = Sqlite3.column_text stmt 3
  ; filename    = Sqlite3.column_text stmt 4
  ; owner_id    = Sqlite3.column_int  stmt 5
  ; is_public   = Sqlite3.column_int  stmt 6 = 1
  ; created_at  = Sqlite3.column_text stmt 7
  ; owner       = Sqlite3.column_text stmt 8
  }

let collect_rows stmt =
  let acc  = ref [] in
  let stop = ref false in
  while not !stop do
    match Sqlite3.step stmt with
    | Sqlite3.Rc.ROW -> acc := row_to_document stmt :: !acc
    | _              -> stop := true
  done;
  List.rev !acc

(** Retourne les docs selon l'authentification :
    - Authentifié : docs publics + ses propres docs privés
    - Non authentifié : docs publics uniquement *)
let handle_list_documents request =
  let db = Db.get_db () in
  let auth_info = match Auth.get_bearer_token request with
    | Some t -> Auth.decode_token t
    | None   -> None
  in
  let (where, stmt) = match auth_info with
    | Some (uid, _, "admin") ->
      (* Admin voit tout *)
      let _ = uid in
      let s = Sqlite3.prepare db (doc_select_sql ()) in
      ("", s)
    | Some (uid, _, _) ->
      (* User connecté : publics + ses privés *)
      let s = Sqlite3.prepare db
        (doc_select_sql ~where:"WHERE d.is_public = 1 OR d.owner_id = ?" ()) in
      Sqlite3.bind_int s 1 (int_of_string uid) |> ignore;
      ("", s)
    | None ->
      let s = Sqlite3.prepare db
        (doc_select_sql ~where:"WHERE d.is_public = 1" ()) in
      ("", s)
  in
  let _ = where in
  let docs = collect_rows stmt in
  Sqlite3.finalize stmt |> ignore;
  Sqlite3.db_close db   |> ignore;
  json_resp (response_ok (`List (List.map document_to_json docs)))

let handle_get_document request =
  let id   = int_of_string (Dream.param request "id") in
  let db   = Db.get_db () in
  let stmt = Sqlite3.prepare db
    (doc_select_sql ~where:"WHERE d.id = ?" ()) in
  Sqlite3.bind_int stmt 1 id |> ignore;
  let result = match Sqlite3.step stmt with
    | Sqlite3.Rc.ROW -> Some (row_to_document stmt)
    | _              -> None
  in
  Sqlite3.finalize stmt |> ignore;
  Sqlite3.db_close db   |> ignore;
  match result with
  | None   -> json_resp ~status:`Not_Found (response_error "Document non trouvé")
  | Some d ->
    (* Vérifier accès si document privé *)
    if not d.is_public then begin
      match Auth.get_bearer_token request with
      | Some t ->
        (match Auth.decode_token t with
         | Some (uid, _, "admin") | Some (uid, _, _)
           when int_of_string uid = d.owner_id ->
           json_resp (response_ok (document_to_json d))
         | Some _ ->
           json_resp ~status:`Forbidden (response_error "Accès refusé")
         | None ->
           json_resp ~status:`Unauthorized (response_error "Authentification requise"))
      | None ->
        json_resp ~status:`Unauthorized (response_error "Authentification requise")
    end else
      json_resp (response_ok (document_to_json d))

let handle_upload_document request =
  Auth.require_auth request (fun uid _uname _role ->
    ensure_upload_dir ();
    let%lwt body = Dream.body request in
    match Yojson.Safe.from_string body with
    | `Assoc fields ->
      let title       = get_str  fields "title" in
      let description = get_str  fields "description" in
      let category    = get_str  fields "category" in
      let filename    = get_str  fields "filename" in
      let content_b64 = get_str  fields "content" in
      let is_public   = get_bool fields "is_public" ~default:true in
      (* Validation *)
      if String.length title < 1 || String.length title > 200 then
        json_resp ~status:`Bad_Request
          (response_error "Le titre est requis (max. 200 caractères)")
      else if filename = "" then
        json_resp ~status:`Bad_Request
          (response_error "Le nom de fichier est requis")
      else begin
        let safe_name = unique_filename filename in
        let filepath  = "uploads/" ^ safe_name in
        (* Écriture du fichier si contenu fourni *)
        let write_ok = ref true in
        (if content_b64 <> "" then
           match Base64.decode content_b64 with
           | Ok content ->
             (try
                let oc = open_out_bin filepath in
                output_string oc content;
                close_out oc
              with _ -> write_ok := false)
           | Error _ -> write_ok := false);
        if not !write_ok then
          json_resp ~status:`Internal_Server_Error
            (response_error "Erreur lors de l'écriture du fichier")
        else begin
          let db   = Db.get_db () in
          let stmt = Sqlite3.prepare db
            {|INSERT INTO documents
                (title, description, category, filename, filepath, owner_id, is_public)
              VALUES (?, ?, ?, ?, ?, ?, ?)|}
          in
          Sqlite3.bind_text stmt 1 title                              |> ignore;
          Sqlite3.bind_text stmt 2 description                        |> ignore;
          Sqlite3.bind_text stmt 3 category                           |> ignore;
          Sqlite3.bind_text stmt 4 safe_name                          |> ignore;
          Sqlite3.bind_text stmt 5 filepath                           |> ignore;
          Sqlite3.bind_int  stmt 6 (int_of_string uid)                |> ignore;
          Sqlite3.bind_int  stmt 7 (if is_public then 1 else 0)       |> ignore;
          let rc     = Sqlite3.step stmt in
          let new_id = Int64.to_int (Sqlite3.last_insert_rowid db) in
          Sqlite3.finalize stmt |> ignore;
          Sqlite3.db_close db   |> ignore;
          (match rc with
           | Sqlite3.Rc.DONE ->
             let d = { id = new_id; title; description; category
                     ; filename = safe_name; owner_id = int_of_string uid
                     ; is_public; created_at = ""; owner = "" } in
             json_resp (response_ok (document_to_json d))
           | _ ->
             json_resp ~status:`Internal_Server_Error
               (response_error "Erreur lors de l'enregistrement"))
        end
      end
    | exception _ ->
      json_resp ~status:`Bad_Request (response_error "Corps JSON invalide")
    | _ ->
      json_resp ~status:`Bad_Request (response_error "Format JSON inattendu"))

let handle_delete_document request =
  Auth.require_auth request (fun uid _uname role ->
    let id = int_of_string (Dream.param request "id") in
    let db = Db.get_db () in
    let chk = Sqlite3.prepare db
      "SELECT owner_id, filepath FROM documents WHERE id = ?" in
    Sqlite3.bind_int chk 1 id |> ignore;
    let auth     = ref false in
    let filepath = ref "" in
    (match Sqlite3.step chk with
     | Sqlite3.Rc.ROW ->
       let owner_id = Sqlite3.column_int  chk 0 in
       filepath := Sqlite3.column_text chk 1;
       if owner_id = int_of_string uid || role = "admin" then
         auth := true
     | _ -> ());
    Sqlite3.finalize chk |> ignore;
    if not !auth then begin
      Sqlite3.db_close db |> ignore;
      json_resp ~status:`Forbidden (response_error "Accès refusé")
    end else begin
      let del = Sqlite3.prepare db "DELETE FROM documents WHERE id = ?" in
      Sqlite3.bind_int del 1 id |> ignore;
      Sqlite3.step del    |> ignore;
      Sqlite3.finalize del |> ignore;
      Sqlite3.db_close db  |> ignore;
      (try
         if Sys.file_exists !filepath then Sys.remove !filepath
       with _ -> ());
      json_resp (response_ok (jstr "Document supprimé avec succès"))
    end)

(** Recherche unifiée : authentifié voit ses privés, sinon publics seulement *)
let handle_search_documents request =
  let q        = Option.value ~default:"" (Dream.query request "q") in
  let category = Option.value ~default:"" (Dream.query request "category") in
  let like     = "%" ^ q ^ "%" in
  let db       = Db.get_db () in
  (* Identifier l'utilisateur connecté *)
  let auth_uid = match Auth.get_bearer_token request with
    | Some t -> (match Auth.decode_token t with
        | Some (uid, _, _) -> Some (int_of_string uid)
        | None -> None)
    | None -> None
  in
  let stmt =
    let base_visibility = match auth_uid with
      | Some uid ->
        Printf.sprintf "(d.is_public = 1 OR d.owner_id = %d)" uid
      | None -> "d.is_public = 1"
    in
    if category <> "" && q <> "" then begin
      let s = Sqlite3.prepare db
        (doc_select_sql
           ~where:(Printf.sprintf
             "WHERE %s AND d.category = ? AND \
              (d.title LIKE ? OR d.description LIKE ?)"
             base_visibility) ()) in
      Sqlite3.bind_text s 1 category |> ignore;
      Sqlite3.bind_text s 2 like     |> ignore;
      Sqlite3.bind_text s 3 like     |> ignore;
      s
    end else if category <> "" then begin
      let s = Sqlite3.prepare db
        (doc_select_sql
           ~where:(Printf.sprintf "WHERE %s AND d.category = ?"
             base_visibility) ()) in
      Sqlite3.bind_text s 1 category |> ignore;
      s
    end else if q <> "" then begin
      let s = Sqlite3.prepare db
        (doc_select_sql
           ~where:(Printf.sprintf
             "WHERE %s AND (d.title LIKE ? OR d.description LIKE ?)"
             base_visibility) ()) in
      Sqlite3.bind_text s 1 like |> ignore;
      Sqlite3.bind_text s 2 like |> ignore;
      s
    end else begin
      (* Pas de filtre : équivalent à list *)
      Sqlite3.prepare db
        (doc_select_sql
           ~where:(Printf.sprintf "WHERE %s" base_visibility) ())
    end
  in
  let docs = collect_rows stmt in
  Sqlite3.finalize stmt |> ignore;
  Sqlite3.db_close db   |> ignore;
  json_resp (response_ok (`List (List.map document_to_json docs)))

let handle_download_document request =
  let id   = int_of_string (Dream.param request "id") in
  let db   = Db.get_db () in
  let stmt = Sqlite3.prepare db
    "SELECT filepath, filename, is_public, owner_id FROM documents WHERE id = ?" in
  Sqlite3.bind_int stmt 1 id |> ignore;
  let result = match Sqlite3.step stmt with
    | Sqlite3.Rc.ROW ->
      Some ( Sqlite3.column_text stmt 0
           , Sqlite3.column_text stmt 1
           , Sqlite3.column_int  stmt 2 = 1
           , Sqlite3.column_int  stmt 3 )
    | _ -> None
  in
  Sqlite3.finalize stmt |> ignore;
  Sqlite3.db_close db   |> ignore;
  match result with
  | None -> Dream.respond ~status:`Not_Found "Document non trouvé"
  | Some (fp, fn, is_public, owner_id) ->
    (* Vérifier accès aux docs privés *)
    let has_access =
      if is_public then true
      else match Auth.get_bearer_token request with
        | Some t -> (match Auth.decode_token t with
            | Some (uid, _, "admin") -> let _ = uid in true
            | Some (uid, _, _) -> int_of_string uid = owner_id
            | None -> false)
        | None -> false
    in
    if not has_access then
      Dream.respond ~status:`Forbidden "Accès refusé"
    else if not (Sys.file_exists fp) then
      Dream.respond ~status:`Not_Found "Fichier physique introuvable"
    else begin
      let ic  = open_in_bin fp in
      let len = in_channel_length ic in
      let buf = Bytes.create len in
      really_input ic buf 0 len;
      close_in ic;
      (* Détecter le type MIME *)
      let mime = match Filename.extension fn with
        | ".pdf"  -> "application/pdf"
        | ".doc" | ".docx" -> "application/msword"
        | ".xls" | ".xlsx" -> "application/vnd.ms-excel"
        | ".png"  -> "image/png"
        | ".jpg" | ".jpeg" -> "image/jpeg"
        | ".txt"  -> "text/plain"
        | _       -> "application/octet-stream"
      in
      Dream.respond
        ~headers:[ ("Content-Disposition",
                    Printf.sprintf "attachment; filename=\"%s\"" fn)
                 ; ("Content-Type", mime)
                 ; ("Access-Control-Allow-Origin", "*")
                 ; ("Content-Length", string_of_int len) ]
        (Bytes.to_string buf)
    end

(** Endpoint de visualisation inline (sans forcer le download) *)
let handle_view_document request =
  let id   = int_of_string (Dream.param request "id") in
  let db   = Db.get_db () in
  let stmt = Sqlite3.prepare db
    "SELECT filepath, filename, is_public, owner_id FROM documents WHERE id = ?" in
  Sqlite3.bind_int stmt 1 id |> ignore;
  let result = match Sqlite3.step stmt with
    | Sqlite3.Rc.ROW ->
      Some ( Sqlite3.column_text stmt 0
           , Sqlite3.column_text stmt 1
           , Sqlite3.column_int  stmt 2 = 1
           , Sqlite3.column_int  stmt 3 )
    | _ -> None
  in
  Sqlite3.finalize stmt |> ignore;
  Sqlite3.db_close db   |> ignore;
  match result with
  | None -> Dream.respond ~status:`Not_Found "Document non trouvé"
  | Some (fp, fn, is_public, owner_id) ->
    let has_access =
      if is_public then true
      else match Auth.get_bearer_token request with
        | Some t -> (match Auth.decode_token t with
            | Some (uid, _, "admin") -> let _ = uid in true
            | Some (uid, _, _) -> int_of_string uid = owner_id
            | None -> false)
        | None -> false
    in
    if not has_access then
      Dream.respond ~status:`Forbidden "Accès refusé"
    else if not (Sys.file_exists fp) then
      Dream.respond ~status:`Not_Found "Fichier introuvable"
    else begin
      let ic  = open_in_bin fp in
      let len = in_channel_length ic in
      let buf = Bytes.create len in
      really_input ic buf 0 len;
      close_in ic;
      let mime = match Filename.extension fn with
        | ".pdf"  -> "application/pdf"
        | ".png"  -> "image/png"
        | ".jpg" | ".jpeg" -> "image/jpeg"
        | ".txt"  -> "text/plain; charset=utf-8"
        | _       -> "application/octet-stream"
      in
      Dream.respond
        ~headers:[ ("Content-Type", mime)
                 ; ("Content-Disposition",
                    Printf.sprintf "inline; filename=\"%s\"" fn)
                 ; ("Access-Control-Allow-Origin", "*")
                 ; ("Content-Length", string_of_int len) ]
        (Bytes.to_string buf)
    end

(* ======================================================
   STATS HANDLERS
   ====================================================== *)

(** Stats admin : vue globale *)
let handle_stats request =
  Auth.require_admin request (fun _uid _uname _role ->
    let db = Db.get_db () in
    let count sql =
      let s = Sqlite3.prepare db sql in
      let n = ref 0 in
      (match Sqlite3.step s with
       | Sqlite3.Rc.ROW -> n := Sqlite3.column_int s 0
       | _ -> ());
      Sqlite3.finalize s |> ignore;
      !n
    in
    let total_docs   = count "SELECT COUNT(*) FROM documents" in
    let total_users  = count "SELECT COUNT(*) FROM users" in
    let pub_docs     = count "SELECT COUNT(*) FROM documents WHERE is_public=1" in
    let priv_docs    = total_docs - pub_docs in
    (* Stats par catégorie *)
    let cat_stmt = Sqlite3.prepare db
      "SELECT category, COUNT(*) FROM documents GROUP BY category ORDER BY COUNT(*) DESC" in
    let categories = ref [] in
    let stop = ref false in
    while not !stop do
      match Sqlite3.step cat_stmt with
      | Sqlite3.Rc.ROW ->
        let cat = Sqlite3.column_text cat_stmt 0 in
        let cnt = Sqlite3.column_int  cat_stmt 1 in
        categories := `Assoc [("category", jstr cat); ("count", jint cnt)]
                      :: !categories
      | _ -> stop := true
    done;
    Sqlite3.finalize cat_stmt |> ignore;
    Sqlite3.db_close db |> ignore;
    json_resp (response_ok (`Assoc [
      ("total_documents",   jint total_docs);
      ("total_users",       jint total_users);
      ("public_documents",  jint pub_docs);
      ("private_documents", jint priv_docs);
      ("by_category",       `List (List.rev !categories));
    ])))

(** Stats user connecté : ses propres documents *)
let handle_user_stats request =
  Auth.require_auth request (fun uid _uname _role ->
    let db  = Db.get_db () in
    let uid_int = int_of_string uid in
    let count sql =
      let s = Sqlite3.prepare db sql in
      Sqlite3.bind_int s 1 uid_int |> ignore;
      let n = ref 0 in
      (match Sqlite3.step s with
       | Sqlite3.Rc.ROW -> n := Sqlite3.column_int s 0
       | _ -> ());
      Sqlite3.finalize s |> ignore;
      !n
    in
    let my_docs    = count "SELECT COUNT(*) FROM documents WHERE owner_id = ?" in
    let my_public  = count "SELECT COUNT(*) FROM documents WHERE owner_id = ? AND is_public = 1" in
    let my_private = my_docs - my_public in
    (* Dernier document uploadé *)
    let last_stmt = Sqlite3.prepare db
      "SELECT title, created_at FROM documents WHERE owner_id = ? ORDER BY created_at DESC LIMIT 1" in
    Sqlite3.bind_int last_stmt 1 uid_int |> ignore;
    let last_doc = ref `Null in
    (match Sqlite3.step last_stmt with
     | Sqlite3.Rc.ROW ->
       last_doc := `Assoc [
         ("title",      jstr (Sqlite3.column_text last_stmt 0));
         ("created_at", jstr (Sqlite3.column_text last_stmt 1));
       ]
     | _ -> ());
    Sqlite3.finalize last_stmt |> ignore;
    Sqlite3.db_close db |> ignore;
    json_resp (response_ok (`Assoc [
      ("my_documents",      jint my_docs);
      ("my_public_docs",    jint my_public);
      ("my_private_docs",   jint my_private);
      ("last_document",     !last_doc);
    ])))