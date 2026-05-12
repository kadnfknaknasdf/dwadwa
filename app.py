from flask import Flask, render_template, request, jsonify
import sqlite3
from datetime import datetime, timedelta
import json

app = Flask(__name__)

# 数据库初始化
def init_db():
    conn = sqlite3.connect('moneywise.db')
    c = conn.cursor()
    
    # 创建交易记录表
    c.execute('''
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT NOT NULL,
            category TEXT NOT NULL,
            amount REAL NOT NULL,
            description TEXT,
            date TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # 创建预算表
    c.execute('''
        CREATE TABLE IF NOT EXISTS budgets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            month TEXT NOT NULL UNIQUE,
            amount REAL NOT NULL
        )
    ''')
    
    conn.commit()
    conn.close()

# 获取数据库连接
def get_db():
    conn = sqlite3.connect('moneywise.db')
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/')
def index():
    return render_template('index.html')

# API: 添加交易记录
@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    data = request.json
    conn = get_db()
    c = conn.cursor()
    
    c.execute('''
        INSERT INTO transactions (type, category, amount, description, date)
        VALUES (?, ?, ?, ?, ?)
    ''', (data['type'], data['category'], data['amount'], 
          data.get('description', ''), data['date']))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'id': c.lastrowid})

# API: 获取交易记录
@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    month = request.args.get('month', datetime.now().strftime('%Y-%m'))
    
    conn = get_db()
    c = conn.cursor()
    
    c.execute('''
        SELECT * FROM transactions 
        WHERE strftime('%Y-%m', date) = ?
        ORDER BY date DESC
    ''', (month,))
    
    rows = c.fetchall()
    transactions = [dict(row) for row in rows]
    conn.close()
    
    return jsonify(transactions)

# API: 删除交易记录
@app.route('/api/transactions/<int:id>', methods=['DELETE'])
def delete_transaction(id):
    conn = get_db()
    c = conn.cursor()
    c.execute('DELETE FROM transactions WHERE id = ?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# API: 获取统计数据
@app.route('/api/statistics', methods=['GET'])
def get_statistics():
    month = request.args.get('month', datetime.now().strftime('%Y-%m'))
    
    conn = get_db()
    c = conn.cursor()
    
    # 总收入
    c.execute('''
        SELECT COALESCE(SUM(amount), 0) as total 
        FROM transactions 
        WHERE type = 'income' AND strftime('%Y-%m', date) = ?
    ''', (month,))
    total_income = c.fetchone()['total']
    
    # 总支出
    c.execute('''
        SELECT COALESCE(SUM(amount), 0) as total 
        FROM transactions 
        WHERE type = 'expense' AND strftime('%Y-%m', date) = ?
    ''', (month,))
    total_expense = c.fetchone()['total']
    
    # 按分类统计支出
    c.execute('''
        SELECT category, SUM(amount) as total 
        FROM transactions 
        WHERE type = 'expense' AND strftime('%Y-%m', date) = ?
        GROUP BY category
    ''', (month,))
    expense_by_category = [dict(row) for row in c.fetchall()]
    
    # 按分类统计收入
    c.execute('''
        SELECT category, SUM(amount) as total 
        FROM transactions 
        WHERE type = 'income' AND strftime('%Y-%m', date) = ?
        GROUP BY category
    ''', (month,))
    income_by_category = [dict(row) for row in c.fetchall()]
    
    conn.close()
    
    return jsonify({
        'total_income': total_income,
        'total_expense': total_expense,
        'balance': total_income - total_expense,
        'expense_by_category': expense_by_category,
        'income_by_category': income_by_category
    })

# API: 设置预算
@app.route('/api/budget', methods=['POST'])
def set_budget():
    data = request.json
    conn = get_db()
    c = conn.cursor()
    
    c.execute('''
        INSERT OR REPLACE INTO budgets (month, amount)
        VALUES (?, ?)
    ''', (data['month'], data['amount']))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# API: 获取预算
@app.route('/api/budget', methods=['GET'])
def get_budget():
    month = request.args.get('month', datetime.now().strftime('%Y-%m'))
    
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM budgets WHERE month = ?', (month,))
    row = c.fetchone()
    conn.close()
    
    if row:
        return jsonify(dict(row))
    return jsonify({'month': month, 'amount': 0})

# API: 导出数据
@app.route('/api/export', methods=['GET'])
def export_data():
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM transactions ORDER BY date DESC')
    rows = c.fetchall()
    conn.close()
    
    transactions = [dict(row) for row in rows]
    return jsonify(transactions)

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
