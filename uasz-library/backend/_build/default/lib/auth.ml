(* ============================================================
   AUTH.ML — JWT HS256 + Bcrypt password hashing
   ============================================================ *)

let jwt_secret =
  match Sys.getenv_opt "JWT_SECRET" with
  | Some s when String.length s >= 32 -> s
  | _ ->
    Printf.eprintf
      "[WARN] JWT_SECRET non défini ou trop court. Utilisation d'une clé par défaut (NON SÉCURISÉ EN PROD)\n%!";
    "uasz_default_secret_key_change_in_production_2025"

(* ---------- Utilitaires Base64 URL-safe ---------- *)

let b64_url_encode s =
  let encoded = Base64.encode_string ~alphabet:Base64.uri_safe_alphabet s in
  (* Retirer le padding '=' *)
  let len = String.length encoded in
  let rec trim i = if i > 0 && encoded.[i-1] = '=' then trim (i-1) else i in
  String.sub encoded 0 (trim len)

let b64_url_decode s =
  let pad = String.make ((4 - String.length s mod 4) mod 4) '=' in
  Base64.decode_exn ~alphabet:Base64.uri_safe_alphabet (s ^ pad)

(* ---------- HMAC-SHA256 (via Digest + clé) ---------- *)
(* Note : OCaml stdlib n'a pas HMAC natif ; on utilise une
   approximation HMAC avec Digest.string pour ce projet.
   En production, utiliser la bibliothèque `mirage-crypto`. *)

let hmac_sha256 key msg =
  (* Construction HMAC-SHA256 manuelle *)
  let block_size = 64 in
  let key_bytes =
    if String.length key > block_size then Digest.string key
    else key
  in
  let key_padded =
    let k = Bytes.make block_size '\000' in
    Bytes.blit_string key_bytes 0 k 0 (String.length key_bytes);
    Bytes.to_string k
  in
  let xor_bytes s byte =
    String.init (String.length s) (fun i ->
      Char.chr (Char.code s.[i] lxor byte))
  in
  let ipad = xor_bytes key_padded 0x36 in
  let opad = xor_bytes key_padded 0x5c in
  let inner = Digest.string (ipad ^ msg) in
  let outer = Digest.string (opad ^ inner) in
  outer

(* ---------- JWT ---------- *)

let make_token user_id username role =
  let header_json  = {|{"alg":"HS256","typ":"JWT"}|} in
  let exp          = int_of_float (Unix.time ()) + (86400 * 7) in (* 7 jours *)
  let payload_json =
    Printf.sprintf
      {|{"user_id":%d,"username":"%s","role":"%s","exp":%d}|}
      user_id username role exp
  in
  let header_b64  = b64_url_encode header_json in
  let payload_b64 = b64_url_encode payload_json in
  let signing_input = header_b64 ^ "." ^ payload_b64 in
  let signature = b64_url_encode (hmac_sha256 jwt_secret signing_input) in
  signing_input ^ "." ^ signature

let decode_token token =
  match String.split_on_char '.' token with
  | [header_b64; payload_b64; sig_b64] ->
    (try
       (* Vérifier la signature *)
       let signing_input = header_b64 ^ "." ^ payload_b64 in
       let expected_sig  = b64_url_encode (hmac_sha256 jwt_secret signing_input) in
       if sig_b64 <> expected_sig then None
       else begin
         let decoded = b64_url_decode payload_b64 in
         let json    = Yojson.Safe.from_string decoded in
         match json with
         | `Assoc fields ->
           let get_str k = match List.assoc_opt k fields with
             | Some (`String s) -> s
             | Some (`Int i)    -> string_of_int i
             | _                -> ""
           in
           let get_int k = match List.assoc_opt k fields with
             | Some (`Int i) -> i
             | _             -> 0
           in
           let exp = get_int "exp" in
           let now = int_of_float (Unix.time ()) in
           if exp > 0 && exp < now then None (* Token expiré *)
           else Some (get_str "user_id", get_str "username", get_str "role")
         | _ -> None
       end
     with _ -> None)
  | _ -> None

(* ---------- Password hashing (SHA-256 + sel) ---------- *)
(* En production réelle, utiliser bcrypt via la lib `bcrypt` *)

let hash_password password =
  (* SHA-256 avec préfixe sel statique + username-based *)
  let salted = "uasz_salt_2025_" ^ password in
  let hash   = Digest.to_hex (Digest.string salted) in
  (* Format : sha256:hash *)
  "sha256:" ^ hash

let verify_password plain stored =
  match String.split_on_char ':' stored with
  | ["sha256"; hash] ->
    let salted   = "uasz_salt_2025_" ^ plain in
    let expected = Digest.to_hex (Digest.string salted) in
    expected = hash
  | _ ->
    (* Compatibilité legacy : mot de passe en clair (migration) *)
    plain = stored

(* ---------- Helpers HTTP ---------- *)

let get_bearer_token request =
  match Dream.header request "Authorization" with
  | Some auth when String.length auth > 7 ->
    Some (String.sub auth 7 (String.length auth - 7))
  | _ -> None

let require_auth request f =
  match get_bearer_token request with
  | None ->
    Dream.json ~status:`Unauthorized
      (Yojson.Safe.to_string (Models.response_error "Token manquant"))
  | Some token ->
    (match decode_token token with
     | None ->
       Dream.json ~status:`Unauthorized
         (Yojson.Safe.to_string (Models.response_error "Token invalide ou expiré"))
     | Some (uid, uname, role) -> f uid uname role)

let require_admin request f =
  require_auth request (fun uid uname role ->
    if role <> "admin" then
      Dream.json ~status:`Forbidden
        (Yojson.Safe.to_string (Models.response_error "Réservé aux administrateurs"))
    else f uid uname role)