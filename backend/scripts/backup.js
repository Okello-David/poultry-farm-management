#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { execSync } = require('child_process');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'poultry_farm.db');
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(__dirname, '..', 'backups');
const S3_BUCKET = process.env.S3_BUCKET;
const S3_REGION = process.env.S3_REGION || 'us-east-1';
const RETENTION_DAYS = parseInt(process.env.BACKUP_RETENTION_DAYS) || 7;

const s3Client = new S3Client({ region: S3_REGION });

function log(message) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${message}`);
}

function error(message) {
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] ERROR: ${message}`);
}

function createBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    log(`Created backup directory: ${BACKUP_DIR}`);
  }
}

function createLocalBackup() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database file not found: ${DB_PATH}`);
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFilename = `poultry_farm_${timestamp}.db`;
  const backupPath = path.join(BACKUP_DIR, backupFilename);

  fs.copyFileSync(DB_PATH, backupPath);
  log(`Created local backup: ${backupFilename}`);

  return backupPath;
}

async function uploadToS3(backupPath) {
  if (!S3_BUCKET) {
    log('S3_BUCKET not configured, skipping S3 upload');
    return false;
  }

  const filename = path.basename(backupPath);
  const fileContent = fs.readFileSync(backupPath);

  try {
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: `backups/${filename}`,
      Body: fileContent,
      ContentType: 'application/octet-stream'
    });

    await s3Client.send(command);
    log(`Uploaded to S3: s3://${S3_BUCKET}/backups/${filename}`);
    return true;
  } catch (err) {
    error(`Failed to upload to S3: ${err.message}`);
    return false;
  }
}

function cleanupOldBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return;

  const files = fs.readdirSync(BACKUP_DIR);
  const now = Date.now();
  const msPerDay = 24 * 60 * 60 * 1000;
  const cutoff = now - (RETENTION_DAYS * msPerDay);

  let deletedCount = 0;

  for (const file of files) {
    const filePath = path.join(BACKUP_DIR, file);
    const stats = fs.statSync(filePath);

    if (stats.mtimeMs < cutoff) {
      fs.unlinkSync(filePath);
      deletedCount++;
      log(`Deleted old backup: ${file}`);
    }
  }

  if (deletedCount > 0) {
    log(`Deleted ${deletedCount} old backup(s)`);
  }
}

async function main() {
  log('Starting database backup...');

  try {
    createBackupDir();

    const backupPath = createLocalBackup();
    await uploadToS3(backupPath);

    cleanupOldBackups();

    log('Backup completed successfully');
    process.exit(0);
  } catch (err) {
    error(`Backup failed: ${err.message}`);
    process.exit(1);
  }
}

main();
