import Redis from 'ioredis';
import { dev } from '$app/environment'; 

let redis;

if (dev) {
    console.log('Mode Développement détecté : Bypass de Redis en local pour éviter les crashs.');

    redis = {
        get: async () => null, 
        set: async () => 'OK',
        del: async () => 0
    };
    
    console.log('🔌 Faux client Redis actif. Vos requêtes locales passent directement par PostgreSQL.');
} else {
    redis = new Redis({
        path: '/home/mama9979/.cpanel/redis/redis.sock',
        password: '9f7c5bee-b8dd-41e4-bc68-70cc27bd3891',
        db: 0
    });

    redis.on('connect', () => console.log('Cache Redis connecté par Socket Unix sur o2switch !'));
    redis.on('error', (err) => console.error('Erreur de connexion Redis en production :', err));
}

export default redis;