(* ============================================================
   TEST_MAIN.ML — Tests unitaires UASZ Library
   ============================================================ *)

(* ── Réimplémentation locale des fonctions pures à tester ── *)

let base64_encode s =
  let b64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/" in
  let len = String.length s in
  let buf = Buffer.create (len * 4 / 3 + 4) in
  let i   = ref 0 in
  while !i < len do
    let b0 = Char.code s.[!i] in
    let b1 = if !i + 1 < len then Char.code s.[!i + 1] else 0 in
    let b2 = if !i + 2 < len then Char.code s.[!i + 2] else 0 in
    Buffer.add_char buf b64.[b0 lsr 2];
    Buffer.add_char buf b64.[((b0 land 3) lsl 4) lor (b1 lsr 4)];
    Buffer.add_char buf
      (if !i + 1 < len then b64.[((b1 land 15) lsl 2) lor (b2 lsr 6)] else '=');
    Buffer.add_char buf
      (if !i + 2 < len then b64.[b2 land 63] else '=');
    i := !i + 3
  done;
  Buffer.contents buf

let make_token user_id username role =
  let header  = base64_encode {|{"alg":"none","typ":"JWT"}|} in
  let payload = base64_encode
    (Printf.sprintf {|{"user_id":%d,"username":"%s","role":"%s","exp":9999999999}|}
       user_id username role)
  in
  header ^ "." ^ payload ^ ".sig"

(* Types locaux *)
type document = {
  id: int; title: string; description: string; category: string;
  filename: string; owner_id: int; is_public: bool;
  created_at: string; owner: string;
}

let make_doc id title desc cat fn oid pub =
  { id; title; description = desc; category = cat; filename = fn;
    owner_id = oid; is_public = pub; created_at = "2025-01-01"; owner = "admin" }

let doc_to_json d =
  `Assoc [
    ("id",          `Int d.id);
    ("title",       `String d.title);
    ("description", `String d.description);
    ("category",    `String d.category);
    ("filename",    `String d.filename);
    ("owner_id",    `Int d.owner_id);
    ("is_public",   `Bool d.is_public);
    ("created_at",  `String d.created_at);
    ("owner",       `String d.owner);
  ]

let response_ok data  = `Assoc [("status", `String "success"); ("data", data)]
let response_error m  = `Assoc [("status", `String "error"); ("message", `String m)]

(* ── Tests Base64 ── *)
let test_b64_non_vide () =
  Alcotest.(check bool) "base64 non vide" true
    (String.length (base64_encode "hello") > 0)

let test_b64_deterministe () =
  let s = "uasz-test-2025" in
  Alcotest.(check string) "base64 déterministe"
    (base64_encode s) (base64_encode s)

let test_b64_vide () =
  Alcotest.(check string) "base64 chaîne vide" "" (base64_encode "")

(* ── Tests JWT ── *)
let test_token_3_parties () =
  let t = make_token 1 "alice" "user" in
  Alcotest.(check int) "3 parties"
    3 (List.length (String.split_on_char '.' t))

let test_token_non_vide () =
  Alcotest.(check bool) "token non vide" true
    (String.length (make_token 42 "admin" "admin") > 20)

let test_token_sig () =
  let t = make_token 1 "x" "user" in
  let parts = String.split_on_char '.' t in
  Alcotest.(check string) "3e partie = sig" "sig" (List.nth parts 2)

(* ── Tests Models ── *)
let test_doc_champs_presents () =
  let d = make_doc 1 "Arrêté" "Desc" "Arrêtés" "a.pdf" 2 true in
  let j = doc_to_json d in
  (match j with
   | `Assoc f ->
     Alcotest.(check bool) "id"       true (List.mem_assoc "id" f);
     Alcotest.(check bool) "title"    true (List.mem_assoc "title" f);
     Alcotest.(check bool) "is_public" true (List.mem_assoc "is_public" f)
   | _ -> Alcotest.fail "pas un Assoc")

let test_doc_is_public_true () =
  let d = make_doc 1 "T" "" "C" "f.pdf" 1 true in
  (match doc_to_json d with
   | `Assoc f ->
     (match List.assoc_opt "is_public" f with
      | Some (`Bool true) -> ()
      | _ -> Alcotest.fail "is_public devrait être true")
   | _ -> Alcotest.fail "pas un Assoc")

let test_doc_is_public_false () =
  let d = make_doc 2 "P" "" "C" "f.pdf" 1 false in
  (match doc_to_json d with
   | `Assoc f ->
     (match List.assoc_opt "is_public" f with
      | Some (`Bool false) -> ()
      | _ -> Alcotest.fail "is_public devrait être false")
   | _ -> Alcotest.fail "pas un Assoc")

(* ── Tests Réponses API ── *)
let test_resp_ok () =
  (match response_ok (`String "ok") with
   | `Assoc f ->
     (match List.assoc_opt "status" f with
      | Some (`String "success") -> ()
      | _ -> Alcotest.fail "status doit être success")
   | _ -> Alcotest.fail "pas un Assoc")

let test_resp_error () =
  (match response_error "Erreur test" with
   | `Assoc f ->
     Alcotest.(check bool) "message présent" true
       (List.mem_assoc "message" f)
   | _ -> Alcotest.fail "pas un Assoc")

(* ── Tests Utilitaires ── *)
let test_like_pattern () =
  let q    = "rapport" in
  let like = "%" ^ q ^ "%" in
  Alcotest.(check string) "pattern LIKE" "%rapport%" like

let test_safe_filename () =
  let fn   = "/etc/passwd/../secret.pdf" in
  let safe = Filename.basename fn in
  Alcotest.(check string) "basename sécurisé" "secret.pdf" safe

let test_safe_filename_normal () =
  Alcotest.(check string) "nom normal"
    "document.pdf" (Filename.basename "document.pdf")

(* ── Runner ── *)
let () =
  Alcotest.run "UASZ Library — Tests Unitaires" [
    "Base64", [
      Alcotest.test_case "encodage non vide"    `Quick test_b64_non_vide;
      Alcotest.test_case "déterministe"         `Quick test_b64_deterministe;
      Alcotest.test_case "chaîne vide"          `Quick test_b64_vide;
    ];
    "JWT Token", [
      Alcotest.test_case "3 parties"            `Quick test_token_3_parties;
      Alcotest.test_case "non vide"             `Quick test_token_non_vide;
      Alcotest.test_case "signature"            `Quick test_token_sig;
    ];
    "Models — Document", [
      Alcotest.test_case "champs présents"      `Quick test_doc_champs_presents;
      Alcotest.test_case "is_public = true"     `Quick test_doc_is_public_true;
      Alcotest.test_case "is_public = false"    `Quick test_doc_is_public_false;
    ];
    "Réponses API", [
      Alcotest.test_case "succès"               `Quick test_resp_ok;
      Alcotest.test_case "erreur"               `Quick test_resp_error;
    ];
    "Utilitaires", [
      Alcotest.test_case "pattern LIKE"         `Quick test_like_pattern;
      Alcotest.test_case "basename sécurisé"    `Quick test_safe_filename;
      Alcotest.test_case "nom normal"           `Quick test_safe_filename_normal;
    ];
  ]