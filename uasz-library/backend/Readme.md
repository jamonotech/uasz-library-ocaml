# Dans le dossier backend/
cd uasz-library/backend

# Installer base64 pour OCaml
opam install base64 alcotest -y
eval $(opam env)

# Compiler
dune build

# Lancer le serveur (port 8080)
dune exec ./bin/main.exe

# Lancer les tests
dune test
