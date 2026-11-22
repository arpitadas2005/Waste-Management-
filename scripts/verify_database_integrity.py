"""
Database Schema & Data Integrity Verification Script.
Checks SQLite WAL mode, PRAGMA integrity, foreign keys, tables, and row counts.
"""

import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "waste_management.db"

def verify_db():
    print(f"Checking database at: {DB_PATH}")
    if not DB_PATH.exists():
        print("ERROR: Database file does not exist!")
        return False

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 1. Integrity check
    cursor.execute("PRAGMA integrity_check;")
    integrity = cursor.fetchall()
    print(f"1. PRAGMA integrity_check: {integrity}")

    # 2. Foreign key check
    cursor.execute("PRAGMA foreign_key_check;")
    fk_violations = cursor.fetchall()
    print(f"2. PRAGMA foreign_key_check (violations): {fk_violations}")

    # 3. Journal mode
    cursor.execute("PRAGMA journal_mode;")
    journal_mode = cursor.fetchone()[0]
    print(f"3. Journal Mode: {journal_mode}")

    # 4. Table inspection
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
    tables = [row[0] for row in cursor.fetchall() if not row[0].startswith("sqlite_")]
    print(f"4. Application Tables ({len(tables)}):")
    for tbl in tables:
        cursor.execute(f"SELECT count(*) FROM {tbl}")
        count = cursor.fetchone()[0]
        print(f"   - {tbl:28s}: {count:5d} records")

    conn.close()
    return True

if __name__ == "__main__":
    verify_db()
