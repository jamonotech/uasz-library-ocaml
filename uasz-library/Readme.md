# === BACKEND ===
cd uasz-library/backend
opam install base64 alcotest -y && eval $(opam env)
dune build                    # Compiler
dune exec ./bin/main.exe      # Lancer sur :8080
dune test                     # Lancer les tests

# === FRONTEND ===
cd uasz-library/frontend
npm install                   # Installer dépendances
npm start                     # Lancer sur :3000
