#!/bin/bash

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_SCRIPT="$SCRIPT_DIR/backup.js"

CRON_SCHEDULE="${CRON_SCHEDULE:-0 2 * * *}"
LOG_FILE="${BACKUP_DIR:-/var/log}/poultry-backup.log"

add_cron_job() {
    echo "Setting up daily backup cron job..."
    echo "Schedule: $CRON_SCHEDULE"
    
    cron_task="cd $SCRIPT_DIR && node $BACKUP_SCRIPT >> $LOG_FILE 2>&1"
    
    (crontab -l 2>/dev/null | grep -v "backup.js"; echo "$CRON_SCHEDULE $cron_task") | crontab -
    
    echo "Cron job installed:"
    crontab -l | grep backup.js || echo "Failed to add cron job"
    
    echo ""
    echo "Backup will run daily at 2:00 AM"
    echo "Logs: $LOG_FILE"
}

remove_cron_job() {
    echo "Removing backup cron job..."
    crontab -l 2>/dev/null | grep -v "backup.js" | crontab -
    echo "Cron job removed"
}

show_status() {
    echo "Current backup cron status:"
    crontab -l 2>/dev/null | grep "backup.js" || echo "No backup cron job found"
    echo ""
    echo "Logs location: $LOG_FILE"
}

case "${1:-install}" in
    install)
        add_cron_job
        ;;
    remove)
        remove_cron_job
        ;;
    status)
        show_status
        ;;
    run)
        echo "Running backup manually..."
        cd "$SCRIPT_DIR" && node "$BACKUP_SCRIPT"
        ;;
    *)
        echo "Usage: $0 {install|remove|run|status}"
        echo ""
        echo "Commands:"
        echo "  install - Install daily backup cron job (default)"
        echo "  remove  - Remove backup cron job"
        echo "  run     - Run backup immediately"
        echo "  status  - Show current backup status"
        echo ""
        echo "Environment variables:"
        echo "  S3_BUCKET        - S3 bucket name for backups"
        echo "  S3_REGION        - AWS region (default: us-east-1)"
        echo "  DB_PATH          - Path to database file"
        echo "  BACKUP_DIR       - Local backup directory"
        echo "  BACKUP_RETENTION_DAYS - Days to keep local backups"
        echo "  CRON_SCHEDULE    - Cron schedule (default: 0 2 * * * = daily 2am)"
        exit 1
        ;;
esac
