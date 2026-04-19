const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8000;

app.use(express.json());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

const dbPath = path.join(__dirname, 'profiles.db');
const db = new sqlite3.Database(dbPath);

db.run(`CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL COLLATE NOCASE,
  gender TEXT,
  gender_probability REAL,
  sample_size INTEGER,
  age INTEGER,
  age_group TEXT,
  country_id TEXT,
  country_probability REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

function classifyAgeGroup(age) {
  if (age <= 12) return 'child';
  if (age <= 19) return 'teenager';
  if (age <= 59) return 'adult';
  return 'senior';
}

async function getGenderData(name) {
  try {
    const response = await axios.get(`https://api.genderize.io?name=${name}`, { timeout: 8000 });
    if (response.data.gender === null || response.data.count === 0) {
      throw new Error('Invalid');
    }
    return { gender: response.data.gender, probability: response.data.probability, count: response.data.count };
  } catch {
    throw { api: 'Genderize' };
  }
}

async function getAgeData(name) {
  try {
    const response = await axios.get(`https://api.agify.io?name=${name}`, { timeout: 8000 });
    if (response.data.age === null) {
      throw new Error('Invalid');
    }
    return { age: response.data.age, count: response.data.count };
  } catch {
    throw { api: 'Agify' };
  }
}

async function getNationalityData(name) {
  try {
    const response = await axios.get(`https://api.nationalize.io?name=${name}`, { timeout: 8000 });
    if (!response.data.country || response.data.country.length === 0) {
      throw new Error('Invalid');
    }
    const topCountry = response.data.country.reduce((a, b) => 
      (a.probability > b.probability) ? a : b
    );
    return { country_id: topCountry.country_id, probability: topCountry.probability };
  } catch {
    throw { api: 'Nationalize' };
  }
}

async function getAllExternalData(name) {
  try {
    const [genderResult, ageResult, nationalityResult] = await Promise.allSettled([
      getGenderData(name),
      getAgeData(name),
      getNationalityData(name)
    ]);

    if (genderResult.status === 'rejected') throw genderResult.reason;
    if (ageResult.status === 'rejected') throw ageResult.reason;
    if (nationalityResult.status === 'rejected') throw nationalityResult.reason;

    const genderData = genderResult.value;
    const ageData = ageResult.value;
    const nationalityData = nationalityResult.value;

    return {
      gender: genderData.gender,
      gender_probability: genderData.probability,
      sample_size: genderData.count,
      age: ageData.age,
      age_group: classifyAgeGroup(ageData.age),
      country_id: nationalityData.country_id,
      country_probability: nationalityData.probability
    };
  } catch (error) {
    return null;
  }
}

const runAsync = (query, params = []) => new Promise((resolve, reject) => {
  db.run(query, params, function(err) { if (err) reject(err); else resolve(this); });
});

const getAsync = (query, params = []) => new Promise((resolve, reject) => {
  db.get(query, params, (err, row) => { if (err) reject(err); else resolve(row); });
});

const allAsync = (query, params = []) => new Promise((resolve, reject) => {
  db.all(query, params, (err, rows) => { if (err) reject(err); else resolve(rows || []); });
});

app.post('/api/profiles', async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'Name is required and cannot be empty'
      });
    }

    const trimmedName = name.trim();

    const existing = await getAsync(
      'SELECT * FROM profiles WHERE LOWER(name) = LOWER(?)',
      [trimmedName]
    );

    if (existing) {
      return res.status(201).json({
        status: 'success',
        message: 'Profile already exists',
        data: {
          id: existing.id,
          name: existing.name,
          gender: existing.gender,
          gender_probability: existing.gender_probability,
          sample_size: existing.sample_size,
          age: existing.age,
          age_group: existing.age_group,
          country_id: existing.country_id,
          country_probability: existing.country_probability,
          created_at: existing.created_at.replace(' ', 'T') + 'Z'
        }
      });
    }

    const apiData = await getAllExternalData(trimmedName);

    if (!apiData) {
      return res.status(502).json({
        status: 'error',
        message: 'Bad Gateway: One or more external APIs returned invalid data'
      });
    }

    const profileId = uuidv4();
    const now = new Date().toISOString();

    await runAsync(
      `INSERT INTO profiles (id, name, gender, gender_probability, sample_size, age, age_group, country_id, country_probability, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        profileId,
        trimmedName,
        apiData.gender,
        apiData.gender_probability,
        apiData.sample_size,
        apiData.age,
        apiData.age_group,
        apiData.country_id,
        apiData.country_probability,
        now.replace('Z', '')
      ]
    );

    res.status(201).json({
      status: 'success',
      data: {
        id: profileId,
        name: trimmedName,
        gender: apiData.gender,
        gender_probability: apiData.gender_probability,
        sample_size: apiData.sample_size,
        age: apiData.age,
        age_group: apiData.age_group,
        country_id: apiData.country_id,
        country_probability: apiData.country_probability,
        created_at: now
      }
    });
    return;

  } catch (error) {
    console.error('POST error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

app.get('/api/profiles', async (req, res) => {
  try {
    const { gender, country_id, age_group } = req.query;

    let query = 'SELECT * FROM profiles WHERE 1=1';
    const params = [];

    if (gender) {
      query += ' AND LOWER(gender) = LOWER(?)';
      params.push(gender);
    }
    if (country_id) {
      query += ' AND LOWER(country_id) = LOWER(?)';
      params.push(country_id);
    }
    if (age_group) {
      query += ' AND LOWER(age_group) = LOWER(?)';
      params.push(age_group);
    }

    const profiles = await allAsync(query, params);

    const data = profiles.map(p => ({
      id: p.id,
      name: p.name,
      gender: p.gender,
      age: p.age,
      age_group: p.age_group,
      country_id: p.country_id
    }));

    return res.status(200).json({
      status: 'success',
      count: profiles.length,
      data
    });

  } catch (error) {
    console.error('GET error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

app.get('/api/profiles/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const profile = await getAsync(
      'SELECT * FROM profiles WHERE id = ?',
      [id]
    );

    if (!profile) {
      return res.status(404).json({
        status: 'error',
        message: 'Profile not found'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: {
        id: profile.id,
        name: profile.name,
        gender: profile.gender,
        gender_probability: profile.gender_probability,
        sample_size: profile.sample_size,
        age: profile.age,
        age_group: profile.age_group,
        country_id: profile.country_id,
        country_probability: profile.country_probability,
        created_at: profile.created_at.replace(' ', 'T') + 'Z'
      }
    });

  } catch (error) {
    console.error('GET/:id error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

app.delete('/api/profiles/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const profile = await getAsync(
      'SELECT * FROM profiles WHERE id = ?',
      [id]
    );

    if (!profile) {
      return res.status(404).json({
        status: 'error',
        message: 'Profile not found'
      });
    }

    await runAsync('DELETE FROM profiles WHERE id = ?', [id]);

    return res.status(204).send();

  } catch (error) {
    console.error('DELETE error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
