const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const { authenticate } = require('./middleware');
require('dotenv').config();

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

router.post('/auth/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  db.run(
    `INSERT INTO users (username, email, password) VALUES (?, ?, ?)`,
    [username, email, hashedPassword],
    function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ id: this.lastID, username, email });
    }
  );
});

router.post('/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }
  db.get(`SELECT * FROM users WHERE email = ?`, [email], async (err, user) => {
    if (err || !user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, avatar: user.avatar, bio: user.bio } });
  });
});

router.get('/users/me', authenticate, (req, res) => {
  const userId = req.user.id;
  db.get(`SELECT id, username, email, avatar, bio, created_at FROM users WHERE id = ?`, [userId], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  });
});

router.put('/users/me', authenticate, (req, res) => {
  const userId = req.user.id;
  const { username, bio } = req.body;
  db.run(`UPDATE users SET username = ?, bio = ? WHERE id = ?`, [username, bio, userId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Profile updated' });
  });
});

router.post('/users/me/avatar', authenticate, upload.single('avatar'), (req, res) => {
  const userId = req.user.id;
  const avatarPath = `/uploads/${req.file.filename}`;
  db.run(`UPDATE users SET avatar = ? WHERE id = ?`, [avatarPath, userId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ avatar: avatarPath });
  });
});

router.post('/posts', authenticate, upload.single('image'), (req, res) => {
  const userId = req.user.id;
  const caption = req.body.caption || '';
  const imagePath = `/uploads/${req.file.filename}`;
  db.run(`INSERT INTO posts (user_id, image, caption) VALUES (?, ?, ?)`, [userId, imagePath, caption], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ id: this.lastID, user_id: userId, image: imagePath, caption, created_at: new Date().toISOString() });
  });
});

router.get('/posts/feed', authenticate, (req, res) => {
  const userId = req.user.id;
  const feedQuery = `
    SELECT posts.*, users.username, users.avatar,
      (SELECT COUNT(*) FROM likes WHERE likes.post_id = posts.id) AS likesCount,
      (SELECT COUNT(*) FROM comments WHERE comments.post_id = posts.id) AS commentsCount,
      EXISTS(SELECT 1 FROM likes WHERE likes.post_id = posts.id AND likes.user_id = ?) AS liked
    FROM posts
    JOIN users ON posts.user_id = users.id
    WHERE users.id = ? OR users.id IN (
      SELECT following_id FROM follows WHERE follower_id = ?
    )
    ORDER BY posts.created_at DESC
  `;
  db.all(feedQuery, [userId, userId, userId], (err, posts) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(posts);
  });
});

router.get('/posts/:id', authenticate, (req, res) => {
  const postId = req.params.id;
  db.get(`SELECT posts.*, users.username, users.avatar FROM posts JOIN users ON posts.user_id = users.id WHERE posts.id = ?`, [postId], (err, post) => {
    if (err || !post) {
      return res.status(404).json({ message: 'Post not found' });
    }
    db.all(`SELECT comments.*, users.username, users.avatar FROM comments JOIN users ON comments.user_id = users.id WHERE comments.post_id = ? ORDER BY comments.created_at ASC`, [postId], (err, comments) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ ...post, comments });
    });
  });
});

router.post('/posts/:id/like', authenticate, (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;
  db.run(`INSERT INTO likes (user_id, post_id) VALUES (?, ?)`, [userId, postId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ liked: true });
  });
});

router.delete('/posts/:id/like', authenticate, (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;
  db.run(`DELETE FROM likes WHERE user_id = ? AND post_id = ?`, [userId, postId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ liked: false });
  });
});

router.post('/posts/:id/comments', authenticate, (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;
  const { content } = req.body;
  if (!content) {
    return res.status(400).json({ message: 'Content is required' });
  }
  db.run(`INSERT INTO comments (user_id, post_id, content) VALUES (?, ?, ?)`, [userId, postId, content], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ id: this.lastID, content, user_id: userId, created_at: new Date().toISOString() });
  });
});

router.get('/users/:id/posts', authenticate, (req, res) => {
  const userId = req.params.id;
  db.all(`SELECT posts.*, users.username, users.avatar FROM posts JOIN users ON posts.user_id = users.id WHERE user_id = ? ORDER BY created_at DESC`, [userId], (err, posts) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(posts);
  });
});

router.post('/users/:id/follow', authenticate, (req, res) => {
  const followerId = req.user.id;
  const followingId = req.params.id;
  if (parseInt(followerId, 10) === parseInt(followingId, 10)) {
    return res.status(400).json({ message: 'Cannot follow yourself' });
  }
  db.run(`INSERT INTO follows (follower_id, following_id) VALUES (?, ?)`, [followerId, followingId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ following: true });
  });
});

router.delete('/users/:id/follow', authenticate, (req, res) => {
  const followerId = req.user.id;
  const followingId = req.params.id;
  db.run(`DELETE FROM follows WHERE follower_id = ? AND following_id = ?`, [followerId, followingId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ following: false });
  });
});

router.get('/users/:id', authenticate, (req, res) => {
  const userId = req.params.id;
  db.get(`SELECT id, username, avatar, bio FROM users WHERE id = ?`, [userId], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    db.get(`SELECT COUNT(*) AS followers FROM follows WHERE following_id = ?`, [userId], (err, followers) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      db.get(`SELECT COUNT(*) AS following FROM follows WHERE follower_id = ?`, [userId], (err, following) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ ...user, followers: followers.followers, following: following.following });
      });
    });
  });
});

module.exports = router;
