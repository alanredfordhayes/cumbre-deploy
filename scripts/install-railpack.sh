#!/bin/sh
set -eu
export LC_ALL=C
umask 077

die() { printf 'Railpack: %s\n' "$*" >&2; exit 1; }
[ "${1-}" = 0.15.4 ] || die 'unsupported RAILPACK_VERSION (expected 0.15.4)'
arch=$(dpkg --print-architecture) || die 'cannot determine Debian architecture'
case "$arch" in
    amd64)
        asset=railpack-v0.15.4-x86_64-unknown-linux-musl.tar.gz
        sha=459d86f5a9d8698bee8c7be4f224a305f51158fe5f44eb528255dfd568e4eaf1 ;;
    arm64)
        asset=railpack-v0.15.4-arm64-unknown-linux-musl.tar.gz
        sha=035856398a88894a7e57dbea44e8c88aacca33a86900d3b8c7750216b424806f ;;
    *) die 'unsupported Debian architecture' ;;
esac

scratch=$(mktemp -d /tmp/railpack.XXXXXXXX)
trap 'rm -rf -- "$scratch"' EXIT
trap 'exit 1' HUP INT TERM
archive=$scratch/asset.tar.gz
fetch() {
    curl -q --noproxy '*' --globoff --proto '=https' \
        --fail --silent --show-error --connect-timeout 15 --max-time 120 \
        --max-filesize 16777216 --output "$archive" \
        --write-out '%{http_code} %{redirect_url}' --url "$1"
}

response=$(fetch "https://github.com/railwayapp/railpack/releases/download/v0.15.4/$asset") \
    || die 'release download failed'
case "$response" in
    '200 ') ;;
    '301 '*|'302 '*|'303 '*|'307 '*|'308 '*)
        redirect=${response#* }
        case "$redirect" in
            *[![:graph:]]*|*\\*|*'#'*) die 'invalid redirect URL' ;;
            https://release-assets.githubusercontent.com/?*) ;;
            *) die 'redirect outside allowed Railpack asset host' ;;
        esac
        response=$(fetch "$redirect") || die 'asset download failed'
        [ "$response" = '200 ' ] || die 'asset endpoint did not return 200'
        ;;
    *) die 'release endpoint did not return 200 or an allowed redirect' ;;
esac

printf '%s  %s\n' "$sha" "$archive" | sha256sum --check --strict --status \
    || die 'archive checksum mismatch'
# Never give tar a filesystem extraction destination. Use only fixed exact
# member names on stdout; no archive paths, ownership, or modes are applied.
tar -xOzf "$archive" --no-wildcards -- railpack > "$scratch/railpack" \
    || die 'cannot read railpack member'
tar -xOzf "$archive" --no-wildcards -- LICENSE > "$scratch/LICENSE" \
    || die 'cannot read LICENSE member'
[ -s "$scratch/railpack" ] || die 'empty railpack member'
[ -s "$scratch/LICENSE" ] || die 'empty LICENSE member'
install -m 0755 -- "$scratch/railpack" /usr/local/bin/railpack \
    || die 'cannot install railpack'
install -D -m 0644 -- "$scratch/LICENSE" /usr/share/doc/railpack/copyright \
    || die 'cannot install Railpack copyright'
