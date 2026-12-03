import sqlite3

conn = sqlite3.connect("database/employees.db")
cursor = conn.cursor()

cursor.execute("DELETE FROM employees")

conn.commit()
conn.close()

print("All employee records deleted.")