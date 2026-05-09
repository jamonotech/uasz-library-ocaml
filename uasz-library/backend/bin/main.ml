(* ============================================================
   MAIN.ML — Point d'entrée du serveur UASZ Library
   ============================================================ *)
let () =
  let port = match Sys.getenv_opt "PORT" with
    | Some p -> int_of_string p
    | None   -> 8080
  in
  Uasz_lib.Db.init ();
  Printf.printf "[SERVER] Démarrage sur http://0.0.0.0:%d\n%!" port;
  Dream.run
    ~interface:"0.0.0.0"
    ~port
  @@ Dream.logger
  @@ Uasz_lib.Router.routes