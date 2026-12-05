#!/usr/bin/env bash
# Publica uma release do ReaDo no GitHub a partir dos artefatos do CI da tag.
#
# Uso: scripts/publish-release.sh <versão sem v> [id do run do Build da tag] [--dry-run]
#   ex.: scripts/publish-release.sh 0.6.0
#
# Antes: a tag vX.Y.Z já está no GitHub, o workflow Build da tag terminou com
# sucesso e docs/release-notes-vX.Y.Z.md termina com a seção "## Checksums
# SHA-256" contendo a linha "Preenchidos com os artefatos do CI da tag `vX.Y.Z`."
# Precisa do `gh` logado (gh auth login --web) com permissão de escrita no repo.
set -euo pipefail

V=${1:?informe a versão, ex.: 0.6.0}
RUN=${2:-}
DRY=${3:-}
if [ "$RUN" = "--dry-run" ]; then DRY=$RUN; RUN=""; fi

REPO_DIR=$(git rev-parse --show-toplevel)
NOTES="$REPO_DIR/docs/release-notes-v$V.md"
[ -s "$NOTES" ] || { echo "faltam as notas: $NOTES"; exit 1; }
cd "$REPO_DIR"

if [ -z "$RUN" ]; then
  RUN=$(gh run list --workflow build.yml --branch "v$V" --status success --limit 1 --json databaseId --jq '.[0].databaseId')
  [ -n "$RUN" ] || { echo "nenhum Build com sucesso para a tag v$V"; exit 1; }
fi

# O run precisa ser o da tag e ter passado.
read -r branch concl < <(gh run view "$RUN" --json headBranch,conclusion --jq '"\(.headBranch) \(.conclusion)"')
[ "$branch" = "v$V" ] || { echo "run $RUN é de '$branch', não da tag v$V"; exit 1; }
[ "$concl" = "success" ] || { echo "run $RUN terminou com '$concl'"; exit 1; }

D=$(mktemp -d "${TMPDIR:-/tmp}/reado-release-$V.XXXXXX")
mkdir -p "$D/raw" "$D/assets"
gh run download "$RUN" -D "$D/raw"
find "$D/raw" -type f -exec cp --update=none {} "$D/assets/" \;
cd "$D/assets"

# Ordem: Linux, Windows, macOS (a mesma do SHA256SUMS das releases anteriores).
expected=(
  "ReaDo-$V-x86_64.AppImage" "ReaDo-$V-amd64.deb" latest-linux.yml
  "ReaDo-$V-x64.exe" "ReaDo-$V-x64.exe.blockmap" latest.yml
  "ReaDo-$V-arm64.dmg" "ReaDo-$V-arm64.dmg.blockmap" "ReaDo-$V-arm64.zip" "ReaDo-$V-arm64.zip.blockmap" latest-mac.yml
)
for f in "${expected[@]}"; do [ -s "$f" ] || { echo "faltando: $f"; ls -la; exit 1; }; done
extra=$(ls | grep -v -x -F "$(printf '%s\n' "${expected[@]}")" || true)
[ -z "$extra" ] || echo "aviso: arquivos a mais (não anexados): $extra"

sha256sum "${expected[@]}" > "SHA256SUMS-v$V.txt"
for f in latest.yml latest-linux.yml latest-mac.yml; do
  grep -q "version: $V" "$f" || { echo "$f sem version: $V"; exit 1; }
done

# Notas: troca o marcador pelo bloco de checksums.
python3 - "$NOTES" "$D/notes.md" "SHA256SUMS-v$V.txt" "$V" <<'EOF'
import sys
from pathlib import Path
src, out, sums, v = sys.argv[1:]
s = Path(src).read_text(encoding='utf-8')
block = "```text\n" + Path(sums).read_text(encoding='utf-8') + "```"
marker = f"Preenchidos com os artefatos do CI da tag `v{v}`."
if marker in s:
    s = s.replace(marker, block)
elif "## Checksums SHA-256" not in s:
    s = s.rstrip("\n") + "\n\n## Checksums SHA-256\n\n" + block + "\n"
else:
    raise SystemExit("seção de checksums existe sem o marcador; revisar à mão")
Path(out).write_text(s, encoding='utf-8')
EOF

cat "SHA256SUMS-v$V.txt"
echo "arquivos em: $D"
if [ "$DRY" = "--dry-run" ]; then echo "(dry-run: nada publicado)"; exit 0; fi

cd "$REPO_DIR"
gh release create "v$V" --verify-tag --title "ReaDo v$V" --notes-file "$D/notes.md" \
  "${expected[@]/#/$D/assets/}" "$D/assets/SHA256SUMS-v$V.txt"
gh release view "v$V" --json url,isDraft,isPrerelease,assets \
  --jq '"\(.url) draft=\(.isDraft) pre=\(.isPrerelease) assets=\(.assets|length)"'
cp "$D/assets/SHA256SUMS-v$V.txt" "$REPO_DIR/docs/SHA256SUMS-v$V.txt"
echo "Copiado para docs/SHA256SUMS-v$V.txt: confira com 'gh release download' + 'sha256sum -c' e faça o commit."
