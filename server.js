'use strict';
require('dotenv').config();
const express     = require('express');
const bodyParser  = require('body-parser');
const cors        = require('cors');
const helmet      = require('helmet');
const mongoose    = require('mongoose');

const apiRoutes         = require('./routes/api.js');
const fccTestingRoutes  = require('./routes/fcctesting.js');
const runner            = require('./test-runner');

const app = express();

// ─── SECURITY HEADERS ────────────────────────────────────────────────────────
// 1. Only allow iFraming on own pages
app.use(helmet.frameguard({ action: 'sameorigin' }));
// 2. No DNS prefetching
app.use(helmet.dnsPrefetchControl({ allow: false }));
// 3. Only send referrer for own pages
app.use(helmet.referrerPolicy({ policy: 'same-origin' }));

// ─── DATABASE ─────────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('MongoDB connected');
}).catch(err => {
  console.error('MongoDB connection error:', err);
});

// ─── MIDDLEWARE ───────────────────────────────────────────────────────────────
app.use('/public', express.static(process.cwd() + '/public'));
app.use(cors({ origin: '*' })); // For FCC testing purposes only
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ─── VIEWS ────────────────────────────────────────────────────────────────────
app.route('/b/:board/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/board.html');
  });

app.route('/b/:board/:threadid')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/thread.html');
  });

app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  });

// ─── ROUTES ───────────────────────────────────────────────────────────────────
fccTestingRoutes(app);
apiRoutes(app);

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use(function (req, res, next) {
  res.status(404).type('text').send('Not Found');
});

// ─── START ────────────────────────────────────────────────────────────────────
const listener = app.listen(process.env.PORT || 3000, function () {
  console.log('Your app is listening on port ' + listener.address().port);
  if (process.env.NODE_ENV === 'test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (e) {
        console.log('Tests are not valid:');
        console.error(e);
      }
    }, 1500);
  }
});

module.exports = app; // for testing