#!/usr/bin/env bash
set -Eeuo pipefail
umask 022

base=/srv/gems
state=$base/deployment
repo=$state/repository.git
remote=https://github.com/hrraju995-netizen/gladmanagesoft.git
database=$base/data/database.sqlite
runtime=$base/runtime/php83
node=$base/runtime/node/bin
services=(gems-psms-api.service gems-psms-web.service)

[[ $(id -u) == 0 && $(hostname) == vmi3806736 ]]
exec 9>"$state/deploy.lock"
flock -n 9 || exit 0

git --git-dir="$repo" fetch --no-tags "$remote" refs/heads/main
commit=$(git --git-dir="$repo" rev-parse --verify 'FETCH_HEAD^{commit}')
if [[ -f "$state/live-commit" && $(<"$state/live-commit") == "$commit" ]]; then
    echo "GEMS is already serving $commit"
    exit 0
fi
if [[ -f "$state/failed-commit" && $(<"$state/failed-commit") == "$commit" ]]; then
    echo "GEMS is keeping the previous release. $commit failed on its last attempt."
    exit 0
fi

previous=$(readlink -f "$base/current")
[[ "$previous" == "$base/release" || "$previous" == "$base/releases/"* ]]
[[ -f "$database" && ! -L "$database" && ! -e "$state/maintenance" ]]
release=$(mktemp -d "$base/releases/${commit:0:12}.XXXXXXXX")
chown gems-psms:gems-psms "$release"
chmod 0711 "$release"

as_gems() {
    runuser -u gems-psms -- "$@"
}

php_env() {
    env LD_LIBRARY_PATH="$runtime/usr/lib/x86_64-linux-gnu" PHP_INI_SCAN_DIR= \
        "$runtime/usr/bin/php8.3" -c "$runtime/gems.ini" "$@"
}

artisan() {
    (
        cd "$release/backend"
        as_gems env LD_LIBRARY_PATH="$runtime/usr/lib/x86_64-linux-gnu" PHP_INI_SCAN_DIR= \
            "$runtime/usr/bin/php8.3" -c "$runtime/gems.ini" artisan "$@"
    )
}

point_current() {
    ln -s "$1" "$state/current.$$" && mv -Tf "$state/current.$$" "$base/current"
}

healthy() {
    for ((attempt = 0; attempt < 20; attempt++)); do
        if curl -fsS --max-time 3 -o /dev/null http://127.0.0.1:3183/ &&
            curl -fsS --max-time 3 -o /dev/null -H 'Host: gems.gladesystems.org' http://127.0.0.1:9083/up; then
            return 0
        fi
        sleep 2
    done
    return 1
}

# Build with the GEMS service identity. Repository code never runs as root.
mark_failed_build() {
    status=$?
    if (( status != 0 )); then
        printf '%s\n' "$commit" > "$state/failed-commit"
    fi
}
trap mark_failed_build EXIT
git --git-dir="$repo" archive "$commit" | as_gems tar --no-same-permissions -xf - -C "$release"
[[ -d "$release/backend" && ! -L "$release/backend" && -d "$release/frontend" && ! -L "$release/frontend" ]]
as_gems ln -s "$state/config/backend.env" "$release/backend/.env"
as_gems mkdir -p "$release"/backend/storage/framework/{cache/data,sessions,views,testing} "$release/backend/storage/logs"
as_gems mv "$release/backend/storage/app/public" "$release/backend/storage/app/public-template"
as_gems ln -s "$base/uploads" "$release/backend/storage/app/public"
as_gems ln -s ../storage/app/public "$release/backend/public/storage"
(
    cd "$release/backend"
    as_gems env LD_LIBRARY_PATH="$state/php-tools/usr/lib/x86_64-linux-gnu:$runtime/usr/lib/x86_64-linux-gnu" PHP_INI_SCAN_DIR= PHPRC="$runtime/gems.ini" \
        COMPOSER_HOME="$base/data/composer" "$runtime/usr/bin/php8.3" -c "$runtime/gems.ini" \
        -d extension=phar.so -d extension="$state/php-tools/usr/lib/php/20230831/zip.so" \
        "$base/runtime/composer.phar" install --no-dev --prefer-dist --no-interaction --optimize-autoloader
)
(
    cd "$release/frontend"
    as_gems env PATH="$node:/usr/bin:/bin" npm ci --cache "$base/data/npm-cache" --prefer-offline --no-fund --no-audit
    as_gems env PATH="$node:/usr/bin:/bin" NEXT_PUBLIC_API_URL=/api NEXT_TELEMETRY_DISABLED=1 npm run build
)

snapshot="$state/backups/$(date -u +%Y%m%dT%H%M%SZ)-${commit:0:12}.sqlite"
backup_ready=0
finished=0

recover() {
    status=$?
    trap - EXIT
    if (( finished )); then
        exit "$status"
    fi
    printf '%s\n' "$commit" > "$state/failed-commit"
    echo "GEMS activation failed. Restoring the previous release." >&2
    if ! systemctl stop "${services[@]}"; then
        exit "$status"
    fi
    if (( backup_ready )); then
        if ! (
            restore=$(mktemp "$base/data/database.restore.XXXXXXXX") &&
            install -m 0600 -o gems-psms -g gems-psms "$snapshot" "$restore" &&
            rm -f -- "$database-wal" "$database-shm" "$database-journal" &&
            mv -Tf "$restore" "$database"
        ); then
            echo "Database recovery failed. GEMS remains in maintenance." >&2
            exit "$status"
        fi
    fi
    if point_current "$previous" && systemctl start "${services[@]}" && healthy; then
        rm -f -- "$state/maintenance"
    else
        echo "Release recovery failed. GEMS remains in maintenance." >&2
    fi
    exit "$status"
}

touch "$state/maintenance"
trap recover EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
systemctl stop "${services[@]}"
if [[ $(readlink -f "$previous/backend/storage/app/public") != "$base/uploads" ]]; then
    as_gems cp -a -n "$previous/backend/storage/app/public/." "$base/uploads/"
fi

(umask 077; php_env -r '
    $source = new SQLite3($argv[1], SQLITE3_OPEN_READONLY);
    $backup = new SQLite3($argv[2], SQLITE3_OPEN_READWRITE | SQLITE3_OPEN_CREATE);
    if (!$source->backup($backup) || $backup->querySingle("PRAGMA quick_check") !== "ok") {
        throw new RuntimeException("GEMS database backup did not pass verification");
    }
' "$database" "$snapshot")
backup_ready=1

artisan migrate --force --no-interaction
artisan config:cache
point_current "$release"
systemctl start "${services[@]}"
healthy
printf '%s\n' "$commit" > "$state/live-commit.next"
mv -Tf "$state/live-commit.next" "$state/live-commit"
rm -f -- "$state/failed-commit"
finished=1
rm -f -- "$state/maintenance"
echo "GEMS deployed $commit"
