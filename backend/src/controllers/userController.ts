import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { db } from '../config/database';

export const getProfile = (req: AuthRequest, res: Response) => {
  const { username } = req.params;

  const query = `
    SELECT 
      u.id, u.username, u.email, u.full_name, u.bio, u.profile_pic, u.created_at,
      (SELECT COUNT(*) FROM posts WHERE user_id = u.id) as posts_count,
      (SELECT COUNT(*) FROM follows WHERE following_id = u.id) as followers_count,
      (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) as following_count,
      (SELECT COUNT(*) FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
    FROM users u
    WHERE u.username = ?
  `;

  db.get(query, [req.userId, username], (err, user: any) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { password, email, ...userProfile } = user;
    res.json(userProfile);
  });
};

export const updateProfile = (req: AuthRequest, res: Response) => {
  const { full_name, bio } = req.body;
  const profile_pic = req.file ? `/uploads/profiles/${req.file.filename}` : undefined;

  let query = 'UPDATE users SET ';
  const params: any[] = [];

  if (full_name !== undefined) {
    query += 'full_name = ?, ';
    params.push(full_name);
  }
  if (bio !== undefined) {
    query += 'bio = ?, ';
    params.push(bio);
  }
  if (profile_pic) {
    query += 'profile_pic = ?, ';
    params.push(profile_pic);
  }

  query = query.slice(0, -2);
  query += ' WHERE id = ?';
  params.push(req.userId);

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: 'Error updating profile' });
    }

    db.get('SELECT id, username, email, full_name, bio, profile_pic FROM users WHERE id = ?', [req.userId], (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching updated profile' });
      }
      res.json(user);
    });
  });
};

export const searchUsers = (req: AuthRequest, res: Response) => {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Search query required' });
  }

  const query = `
    SELECT id, username, full_name, profile_pic
    FROM users
    WHERE username LIKE ? OR full_name LIKE ?
    LIMIT 20
  `;

  db.all(query, [`%${q}%`, `%${q}%`], (err, users) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(users);
  });
};

export const followUser = (req: AuthRequest, res: Response) => {
  const { userId } = req.params;

  if (parseInt(userId) === req.userId) {
    return res.status(400).json({ error: 'Cannot follow yourself' });
  }

  db.run('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)', [req.userId, userId], function (err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'Already following this user' });
      }
      return res.status(500).json({ error: 'Server error' });
    }

    // Create notification
    db.run(
      'INSERT INTO notifications (user_id, type, content, related_user_id) VALUES (?, ?, ?, ?)',
      [userId, 'follow', 'started following you', req.userId],
      () => {}
    );

    res.json({ message: 'User followed successfully' });
  });
};

export const unfollowUser = (req: AuthRequest, res: Response) => {
  const { userId } = req.params;

  db.run('DELETE FROM follows WHERE follower_id = ? AND following_id = ?', [req.userId, userId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (this.changes === 0) {
      return res.status(400).json({ error: 'Not following this user' });
    }
    res.json({ message: 'User unfollowed successfully' });
  });
};

export const getFollowers = (req: AuthRequest, res: Response) => {
  const { username } = req.params;

  const query = `
    SELECT u.id, u.username, u.full_name, u.profile_pic
    FROM users u
    INNER JOIN follows f ON u.id = f.follower_id
    INNER JOIN users target ON target.id = f.following_id
    WHERE target.username = ?
  `;

  db.all(query, [username], (err, followers) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(followers);
  });
};

export const getFollowing = (req: AuthRequest, res: Response) => {
  const { username } = req.params;

  const query = `
    SELECT u.id, u.username, u.full_name, u.profile_pic
    FROM users u
    INNER JOIN follows f ON u.id = f.following_id
    INNER JOIN users target ON target.id = f.follower_id
    WHERE target.username = ?
  `;

  db.all(query, [username], (err, following) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(following);
  });
};
