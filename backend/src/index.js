require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../../frontend')));

// API 1: Thống kê doanh số theo từng dòng sản phẩm (Product Lines)
app.get('/api/sales-by-product-line', async (req, res) => {
    try {
        const { year } = req.query;
        let salesData;
        
        if (year && year !== 'all') {
            salesData = await prisma.$queryRaw`
                SELECT p.productLine, SUM(od.quantityOrdered * od.priceEach) as totalSales
                FROM products p
                JOIN orderdetails od ON p.productCode = od.productCode
                JOIN orders o ON od.orderNumber = o.orderNumber
                WHERE YEAR(o.orderDate) = ${Number(year)}
                GROUP BY p.productLine
            `;
        } else {
            salesData = await prisma.$queryRaw`
                SELECT p.productLine, SUM(od.quantityOrdered * od.priceEach) as totalSales
                FROM products p
                JOIN orderdetails od ON p.productCode = od.productCode
                GROUP BY p.productLine
            `;
        }
        
        // Prisma $queryRaw trả về kiểu Decimal/BigInt cho SUM, cần convert sang Number để JSON.stringify không lỗi
        const formattedData = salesData.map(item => ({
            productLine: item.productLine,
            totalSales: Number(item.totalSales)
        }));

        res.json(formattedData);
    } catch (error) {
        console.error('Error fetching sales data:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// API 2: Tìm kiếm đơn hàng theo mã khách hàng
app.get('/api/orders/:customerNumber', async (req, res) => {
    try {
        const customerNumber = parseInt(req.params.customerNumber);
        if (isNaN(customerNumber)) {
            return res.status(400).json({ error: 'Invalid customer number' });
        }

        console.log("Searching orders for customer:", customerNumber);
        const orders = await prisma.orders.findMany({
            where: {
                customerNumber: customerNumber
            }
        });
        console.log("Found orders:", orders);

        res.json(orders);
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// API 3: Dữ liệu Pivot Table (Rows: Status, Cols: Month, Value: Quantity)
app.get('/api/pivot-data', async (req, res) => {
    try {
        const pivotData = await prisma.$queryRaw`
            SELECT o.status, MONTH(o.orderDate) as month, SUM(od.quantityOrdered) as totalQuantity
            FROM orders o
            JOIN orderdetails od ON o.orderNumber = od.orderNumber
            GROUP BY o.status, MONTH(o.orderDate)
        `;
        
        const formattedData = pivotData.map(item => ({
            status: item.status,
            month: Number(item.month),
            totalQuantity: Number(item.totalQuantity)
        }));

        res.json(formattedData);
    } catch (error) {
        console.error('Error fetching pivot data:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Khởi tạo Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// API 4: Chatbot AI cơ bản (Nâng cấp với Gemini)
app.post('/api/chat', async (req, res) => {
    try {
        const { message } = req.body;
        if (!message) return res.status(400).json({ error: 'Message is required' });

        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({ error: 'GEMINI_API_KEY is missing in .env' });
        }

        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        // BƯỚC 1: EXTRACT INTENT
        const extractPrompt = `
You are an intent extractor for a database chatbot.
User message: "${message}"
Return ONLY a JSON object with:
- "action": ONE OF ["TOTAL_REVENUE", "COUNT_ORDERS", "FIND_CUSTOMER", "UNKNOWN"]
- "params": Extracted params like {"year": 2003, "customerNumber": 112} or empty object.
No markdown block, just raw JSON string.
`;
        const extractResult = await model.generateContent(extractPrompt);
        const extractText = extractResult.response.text().replace(/\`\`\`json/g, '').replace(/\`\`\`/g, '').trim();
        
        let intent;
        try {
            intent = JSON.parse(extractText);
        } catch (e) {
            console.error("Failed to parse intent JSON:", extractText);
            intent = { action: 'UNKNOWN', params: {} };
        }
        console.log("Extracted Intent:", intent);

        // BƯỚC 2: DATABASE EXECUTION
        let dbResult = "No query executed";
        try {
            if (intent.action === 'TOTAL_REVENUE') {
                let queryResult;
                if (intent.params.year) {
                    queryResult = await prisma.$queryRaw`
                        SELECT SUM(od.quantityOrdered * od.priceEach) as total
                        FROM orderdetails od
                        JOIN orders o ON od.orderNumber = o.orderNumber
                        WHERE YEAR(o.orderDate) = ${Number(intent.params.year)}
                    `;
                } else {
                    queryResult = await prisma.$queryRaw`SELECT SUM(quantityOrdered * priceEach) as total FROM orderdetails`;
                }
                dbResult = `Tổng doanh thu: $${Number(queryResult[0].total)}`;
            } else if (intent.action === 'COUNT_ORDERS') {
                if (intent.params.year) {
                    const count = await prisma.$queryRaw`
                        SELECT COUNT(*) as total FROM orders WHERE YEAR(orderDate) = ${Number(intent.params.year)}
                    `;
                    dbResult = `Số đơn hàng: ${Number(count[0].total)}`;
                } else {
                    const count = await prisma.orders.count();
                    dbResult = `Số đơn hàng: ${count}`;
                }
            } else if (intent.action === 'FIND_CUSTOMER') {
                if (intent.params.customerNumber) {
                    const customer = await prisma.$queryRaw`
                        SELECT * FROM customers WHERE customerNumber = ${Number(intent.params.customerNumber)}
                    `;
                    dbResult = customer.length > 0 ? JSON.stringify(customer[0]) : "Không tìm thấy khách hàng";
                } else {
                    dbResult = "Thiếu mã khách hàng";
                }
            }
        } catch (dbErr) {
            console.error("DB Query error:", dbErr);
            dbResult = "Database query failed.";
        }
        console.log("DB Result:", dbResult);

        // BƯỚC 3: NATURAL RESPONSE GENERATION
        const generatePrompt = `
You are a friendly customer service AI for ClassicModels store.
User asked: "${message}"
The database returned this raw data: "${dbResult}"

Answer the user directly, concisely, and naturally in Vietnamese based ONLY on the database result. 
Do not say "The database returned" or similar phrases. Just give the answer naturally. 
If the result is "No query executed", say you can only help with total revenue, order count, or finding a customer.
`;
        const genResult = await model.generateContent(generatePrompt);
        
        res.json({ reply: genResult.response.text() });

    } catch (error) {
        console.error('Error in chat api:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
