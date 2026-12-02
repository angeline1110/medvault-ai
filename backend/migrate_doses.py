
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "medvault.db"

conn = sqlite3.connect(DB_PATH)

try:
    # Check whether old dose records have a medicine time
    missing_times = conn.execute("""
        SELECT COUNT(*)
        FROM medicine_doses d
        JOIN medicines m ON m.id = d.medicine_id
        WHERE m.time IS NULL
    """).fetchone()[0]

    if missing_times:
        raise Exception(
            f"{missing_times} existing dose records have no "
            "medicine time. Migration stopped to protect your data."
        )

    # Disable foreign keys before replacing the dose table
    conn.execute("PRAGMA foreign_keys = OFF")

    with conn:
        # Create the new schedule-times table
        conn.execute("""
            CREATE TABLE IF NOT EXISTS medicine_schedule_times (
                id INTEGER PRIMARY KEY,
                medicine_id INTEGER NOT NULL,
                dose_time TIME NOT NULL,
                FOREIGN KEY (medicine_id)
                    REFERENCES medicines(id),
                UNIQUE (medicine_id, dose_time)
            )
        """)

        # Preserve each medicine's existing scheduled time
        conn.execute("""
            INSERT OR IGNORE INTO medicine_schedule_times
                (medicine_id, dose_time)
            SELECT id, time
            FROM medicines
            WHERE time IS NOT NULL
        """)

        # Create the replacement dose table
        conn.execute("""
            CREATE TABLE medicine_doses_new (
                id INTEGER PRIMARY KEY,
                medicine_id INTEGER NOT NULL,
                dose_date DATE NOT NULL,
                dose_time TIME NOT NULL,
                status VARCHAR NOT NULL DEFAULT 'Pending',
                FOREIGN KEY (medicine_id)
                    REFERENCES medicines(id),
                UNIQUE (medicine_id, dose_date, dose_time)
            )
        """)

        # Copy existing dose records and preserve their statuses
        conn.execute("""
            INSERT INTO medicine_doses_new
                (id, medicine_id, dose_date, dose_time, status)
            SELECT
                d.id,
                d.medicine_id,
                d.dose_date,
                m.time,
                d.status
            FROM medicine_doses d
            JOIN medicines m ON m.id = d.medicine_id
        """)

        # Replace the old table
        conn.execute("DROP TABLE medicine_doses")

        conn.execute("""
            ALTER TABLE medicine_doses_new
            RENAME TO medicine_doses
        """)

    print("Migration completed successfully!")
    print("Existing dose records and statuses were preserved.")

finally:
    conn.close()
