/**
 * MongoDB initialisation script.
 * Runs once when the container is first created.
 * Creates a dedicated application user with least-privilege access.
 *
 * Environment variables injected by docker-compose:
 *   MONGO_INITDB_ROOT_USERNAME / MONGO_INITDB_ROOT_PASSWORD  (root)
 *   MONGO_APP_PASSWORD  (application user — set in .env)
 */

// Switch to the application database
db = db.getSiblingDB('plant_care_db');

// Create a dedicated app user with readWrite on this DB only
db.createUser({
  user: 'appuser',
  pwd:  process.env.MONGO_APP_PASSWORD || 'changeme_in_env',
  roles: [{ role: 'readWrite', db: 'plant_care_db' }],
});

// Create collections upfront so indexes can be applied immediately
const collections = [
  'users', 'nurseries', 'plants', 'requests',
  'notifications', 'activities', 'payments',
  'chat_messages', 'chat_rooms',
];
collections.forEach(name => {
  if (!db.getCollectionNames().includes(name)) {
    db.createCollection(name);
    print('Created collection: ' + name);
  }
});

// Unique index on users.email
db.users.createIndex({ email: 1 }, { unique: true, background: true });

print('MongoDB initialisation complete.');
