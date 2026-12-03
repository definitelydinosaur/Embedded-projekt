import sqlite3

conn = sqlite3.connect("database/employees.db")
cursor = conn.cursor()

cursor.execute("SELECT * FROM employees")

rows = cursor.fetchall()

for row in rows:
    print(f"ID: {row[0]}")
    print(f"Name: {row[1]}")
    print(f"Embedding Size: {len(row[2])} bytes")
    print("-" * 40)

conn.close()