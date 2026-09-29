import postgres from 'postgres';
import { env } from '$env/dynamic/private';

const sql = postgres({
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    max: 5,
    idle_timeout: 2
});

export default sql;