
const sql = require("mssql");
require("dotenv").config();

const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_NAME,
    port: 1433,

    connectionTimeout: 60000,
    requestTimeout: 60000,

    options: {
        encrypt: true,
        trustServerCertificate: false
    },

    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

let pool;

async function connectDB() {
    if (pool && pool.connected) {
        return pool;
    }

    pool = await sql.connect(config);

    console.log("Azure SQL connected!");

    return pool;
}

module.exports = { sql, connectDB };
