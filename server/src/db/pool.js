import mysql from "mysql2/promise";

export const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "localhost",
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || "affiliate",
  password: process.env.MYSQL_PASSWORD || "",
  database: process.env.MYSQL_DATABASE || "affiliate_articles",
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
  // The app and MySQL run on the same trusted host (droplet/localhost), so
  // retrieving the server's RSA key over the loopback connection is safe.
  allowPublicKeyRetrieval: true,
});
