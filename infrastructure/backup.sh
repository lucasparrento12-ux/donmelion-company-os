#!/bin/sh
# Um backup por dia. Só conta como feito depois de conferido (pg_restore --list); guarda os últimos KEEP.
while true; do
  f="/backups/donmelion-$(date +%Y%m%d-%H%M%S).dump"
  if pg_dump -Fc -f "$f.parcial" && pg_restore --list "$f.parcial" >/dev/null; then mv "$f.parcial" "$f"; echo "backup ok: $f"; ls -1t /backups/donmelion-*.dump | tail -n +$((KEEP + 1)) | xargs -r rm --; else echo "BACKUP FALHOU" >&2; fi
  sleep 86400
done
