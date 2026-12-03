#!/bin/sh
# Respaldo diario: copia consistente de la base (funciona con el servidor en marcha) y borra las de más
# de 14 días. Cron del usuario game (`crontab -e`):
#   30 4 * * * /home/game/ascii-mmo/deploy/backup.sh >> /home/game/backup.log 2>&1
# Fuera del servidor: descomentar la última línea (rsync a otra máquina) o usar rclone a un bucket.
# Los respaldos tienen hashes de contraseñas y tokens: nunca a un repositorio ni a un lugar público.
set -e
cd "$(dirname "$0")/.."
node scripts/db.js backup
find backups -name 'game-*.db' -mtime +14 -delete
# rsync -a backups/ usuario@otra-maquina:respaldos-ascii-mmo/
