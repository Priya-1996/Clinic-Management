
const express = require('express');
const path = require('path');
const mysql2 = require('mysql2');
const bodyParser = require('body-parser');
const session = require('express-session');
const app = express();
const multer = require('multer');

const db = mysql2.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'clinicmanage'
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({ secret: 'clinic_secret', resave: false, saveUninitialized: true }));
app.use(express.static('public'));
// app.use('/uploads', express.static('uploads'));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.get('/', (req, res) => {
  res.render('home');
});

app.get('/login', (req, res) => {
  res.render('login');
});

app.get('/contact', (req, res) => {
  res.render('contact');
});

// app.post('/login', async (req, res) => {
//   const { username, password, role } = req.body;
//   try {
//     const [users] = await db.promise().query('SELECT * FROM users WHERE username = ? AND password = ? AND role = ?', [username, password, role]);
//     if (users.length > 0) {
//       req.session.user = { username, password, role };
//       //res.redirect(`/${role}`);
//     } else {
//       res.send('Invalid login credentials');
//     }
//   } catch (err) {
//     res.status(500).send('Database error');
//   }
// });

app.post('/loginrole', async (req, res) => {
  const { username, password, role } = req.body;
  try {
    const [users] = await db.promise().query(
      'SELECT * FROM users WHERE username = ? AND password = ? AND role = ?',
      [username, password, role]
    );
    if (users.length > 0) {
      req.session.user = { username, role };
      res.redirect(`/${role}`);
    } else {
      res.send('Invalid login credentials');
    }
  } catch (err) {
    console.error('Login DB Error:', err.message);
    res.status(500).send('Database error');
  }
});



app.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.send('Error logging out');
    res.redirect('/');
  });
});

app.get('/doctor', async (req, res) => {
  if (req.session.user?.role === 'doctor') {
    const [patients] = await db.promise().query('SELECT * FROM patients');
    res.render('doctor', { patients, username: req.session.user.username });
  } else {
    res.redirect('/');
  }
});

app.get('/receptionist', async (req, res) => {
  if (req.session.user?.role === 'receptionist') {
    const [patients] = await db.promise().query('SELECT * FROM patients');
    const [result] = await db.promise().query('SELECT MAX(token) as lastToken FROM patients');
    const tokenCounter = result[0].lastToken + 1 || 1;
    res.render('receptionist', { patients, tokenCounter, username: req.session.user.username });
  } else {
    res.redirect('/');
  }
});


// const storage = multer.diskStorage({
//   destination: (req, file, cb) => {
//     cb(null, 'uploads/');
//   },
//   filename: (req, file, cb) => {
//     cb(null, Date.now() + path.extname(file.originalname));
//   }
// });
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, 'uploads'));   // saves into /uploads
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });
app.post('/add-patient', upload.single('prescription'), async (req, res) => {
  try {
    const { name, age, doctor, phone } = req.body;
    let charges = 600;
    const prescription = req.file ? req.file.filename : null;

    // Get latest token number
    const [tokenResult] = await db.promise().query('SELECT MAX(token) as lastToken FROM patients');
    const token = tokenResult[0].lastToken + 1 || 1;

    // Check if phone number already exists
    const [existingPhone] = await db.promise().query('SELECT * FROM patients WHERE phone = ?', [phone]);

    if (existingPhone.length === 0) {
      charges += 100; // Add ₹100 token fee only for new numbers
    }

    // Insert patient
    await db.promise().query(
      'INSERT INTO patients (token, name, age, doctor, prescription, charges, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [token, name, age, doctor, prescription, charges, phone]
    );

    return res.render('thankyou');
    //console.log('Success adding patient');
  } catch (error) {
    console.error('Error adding patient:', error);
    res.status(500).send('Internal Server Error');
  }
});

app.listen(4000, () => console.log('Server running on http://localhost:4000'));