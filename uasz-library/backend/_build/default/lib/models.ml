(* ============================================================
   MODELS.ML — Types et sérialisation JSON
   ============================================================ *)

type user = {
  id         : int;
  username   : string;
  role       : string;
  created_at : string;
}

type document = {
  id          : int;
  title       : string;
  description : string;
  category    : string;
  filename    : string;
  owner_id    : int;
  is_public   : bool;
  created_at  : string;
  owner       : string;
}

let jstr s  = `String s
let jint i  = `Int i
let jbool b = `Bool b

let user_to_json (u : user) =
  `Assoc [
    ("id",         jint    u.id);
    ("username",   jstr    u.username);
    ("role",       jstr    u.role);
    ("created_at", jstr    u.created_at);
  ]

let document_to_json d =
  `Assoc [
    ("id",          jint  d.id);
    ("title",       jstr  d.title);
    ("description", jstr  d.description);
    ("category",    jstr  d.category);
    ("filename",    jstr  d.filename);
    ("owner_id",    jint  d.owner_id);
    ("is_public",   jbool d.is_public);
    ("created_at",  jstr  d.created_at);
    ("owner",       jstr  d.owner);
  ]

let response_ok data =
  `Assoc [("status", jstr "success"); ("data", data)]

let response_error msg =
  `Assoc [("status", jstr "error"); ("message", jstr msg)]