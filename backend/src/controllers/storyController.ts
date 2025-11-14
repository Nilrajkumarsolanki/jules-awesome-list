import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { db } from '../config/database';

export const createStory = (req: AuthRequest, res: Response) => {
  const image_url = req.file ? `/uploads/stories/${req.file.filename}` : null;

  if (!image_url) {
    return res.status(400).json({ error: 'Image is required' });
  }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  db.run('INSERT INTO stories (user_id, image_url, expires_at) VALUES (?, ?, ?)', [req.userId, image_url, expiresAt], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Error creating story' });
    }

    const query = `
      SELECT s.*, u.username, u.full_name, u.profile_pic
      FROM stories s
      INNER JOIN users u ON s.user_id = u.id
      WHERE s.id = ?
    `;

    db.get(query, [this.lastID], (err, story) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching story' });
      }
      res.status(201).json(story);
    });
  });
};

export const getStories = (req: AuthRequest, res: Response) => {
  const now = new Date().toISOString();

  const query = `
    SELECT 
      u.id as user_id, u.username, u.full_name, u.profile_pic,
      json_group_array(
        json_object(
          'id', s.id,
          'image_url', s.image_url,
          'created_at', s.created_at,
          'expires_at', s.expires_at
        )
      ) as stories
    FROM users u
    INNER JOIN stories s ON u.id = s.user_id
    WHERE s.expires_at > ? AND (
      u.id IN (SELECT following_id FROM follows WHERE follower_id = ?)
      OR u.id = ?
    )
    GROUP BY u.id
    ORDER BY MAX(s.created_at) DESC
  `;

  db.all(query, [now, req.userId, req.userId], (err, stories: any[]) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }

    const formattedStories = stories.map(story => ({
      ...story,
      stories: JSON.parse(story.stories)
    }));

    res.json(formattedStories);
  });
};

export const getUserStories = (req: AuthRequest, res: Response) => {
  const { username } = req.params;
  const now = new Date().toISOString();

  const query = `
    SELECT s.*, u.username, u.full_name, u.profile_pic
    FROM stories s
    INNER JOIN users u ON s.user_id = u.id
    WHERE u.username = ? AND s.expires_at > ?
    ORDER BY s.created_at ASC
  `;

  db.all(query, [username, now], (err, stories) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(stories);
  });
};

export const deleteStory = (req: AuthRequest, res: Response) => {
  const { storyId } = req.params;

  db.get('SELECT user_id FROM stories WHERE id = ?', [storyId], (err, story: any) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }
    if (story.user_id !== req.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this story' });
    }

    db.run('DELETE FROM stories WHERE id = ?', [storyId], function (err) {
      if (err) {
        return res.status(500).json({ error: 'Error deleting story' });
      }
      res.json({ message: 'Story deleted successfully' });
    });
  });
};
