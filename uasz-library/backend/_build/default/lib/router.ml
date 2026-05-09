(* ============================================================
   ROUTER.ML — Définition centralisée des routes
   ============================================================ *)

let cors_preflight _ =
  Dream.respond
    ~headers:Handlers.cors_headers ""

let routes =
  Dream.router [
    (* CORS preflight *)
    Dream.options "/**" cors_preflight;

    (* Authentification *)
    Dream.post "/api/auth/register" Handlers.handle_register;
    Dream.post "/api/auth/login"    Handlers.handle_login;
    Dream.get  "/api/auth/me"       Handlers.handle_me;

    (* Documents *)
    Dream.get    "/api/documents"               Handlers.handle_list_documents;
    Dream.get    "/api/documents/search"        Handlers.handle_search_documents;
    Dream.get    "/api/documents/:id"           Handlers.handle_get_document;
    Dream.post   "/api/documents"               Handlers.handle_upload_document;
    Dream.delete "/api/documents/:id"           Handlers.handle_delete_document;
    Dream.get    "/api/documents/:id/download"  Handlers.handle_download_document;
    Dream.get    "/api/documents/:id/view"      Handlers.handle_view_document;

    (* Stats *)
    Dream.get "/api/stats"       Handlers.handle_stats;
    Dream.get "/api/stats/me"    Handlers.handle_user_stats;
  ]