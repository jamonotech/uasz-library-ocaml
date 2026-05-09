(* ============================================================
   DB.ML — Connexion SQLite et initialisation
   ============================================================ *)

let db_path =
  match Sys.getenv_opt "DB_PATH" with
  | Some p -> p
  | None   -> "uasz_library.db"

let get_db () = Sqlite3.db_open db_path

let exec_sql db sql =
  match Sqlite3.exec db sql with
  | Sqlite3.Rc.OK -> ()
  | rc ->
    Printf.eprintf "[DB ERROR] %s — requête: %s\n%!"
      (Sqlite3.Rc.to_string rc) sql

let init () =
  let db = get_db () in
  (* Activer les foreign keys *)
  exec_sql db "PRAGMA foreign_keys = ON";
  exec_sql db {|CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT UNIQUE NOT NULL,
    password   TEXT NOT NULL,
    role       TEXT NOT NULL DEFAULT 'user',
    created_at TEXT DEFAULT (datetime('now'))
  )|};
  exec_sql db {|CREATE TABLE IF NOT EXISTS documents (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    description TEXT DEFAULT '',
    category    TEXT DEFAULT 'Autre',
    filename    TEXT NOT NULL,
    filepath    TEXT NOT NULL,
    owner_id    INTEGER NOT NULL,
    is_public   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
  )|};
  (* Index pour la recherche *)
  exec_sql db
    "CREATE INDEX IF NOT EXISTS idx_docs_category ON documents(category)";
  exec_sql db
    "CREATE INDEX IF NOT EXISTS idx_docs_public ON documents(is_public)";
  exec_sql db
    "CREATE INDEX IF NOT EXISTS idx_docs_owner ON documents(owner_id)";
  (* Compte admin par défaut — mot de passe haché *)
  let admin_hash = Auth.hash_password "Admin@UASZ2025!" in
  exec_sql db
    (Printf.sprintf
       "INSERT OR IGNORE INTO users (username, password, role) \
        VALUES ('admin', '%s', 'admin')"
       admin_hash);
  Sqlite3.db_close db |> ignore;
  Printf.printf "[DB] Base de données initialisée : %s\n%!" db_path