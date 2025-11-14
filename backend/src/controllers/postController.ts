import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { db } from '../config/database';

export const createPost = (req: AuthRequest, res: Response) => {
  const { caption } = req.body;
  const image_url = req.file ? `/uploads/posts/${req.file.filename}` : null;

  if (!image_url) {
    return res.status(400).json({ error: 'Image is required' });
  }

  db.run('INSERT INTO posts (user_id, image_url, caption) VALUES (?, ?, ?)', [req.userId, image_url, caption || ''], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Error creating post' });
    }

    const query = `
      SELECT 
        p.*,
        u.username, u.full_name, u.profile_pic,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
      FROM posts p
      INNER JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `;

    db.get(query, [req.userId, this.lastID], (err, post) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching post' });
      }
      res.status(201).json(post);
    });
  });
};

export const getFeed = (req: AuthRequest, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  const query = `
    SELECT 
      p.*,
      u.username, u.full_name, u.profile_pic,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
    FROM posts p
    INNER JOIN users u ON p.user_id = u.id
    WHERE p.user_id IN (
      SELECT following_id FROM follows WHERE follower_id = ?
    ) OR p.user_id = ?
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `;

  db.all(query, [req.userId, req.userId, req.userId, limit, offset], (err, posts) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(posts);
  });
};

export const getExplorePosts = (req: AuthRequest, res: Response) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  const query = `
    SELECT 
      p.*,
      u.username, u.full_name, u.profile_pic,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
    FROM posts p
    INNER JOIN users u ON p.user_id = u.id
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `;

  db.all(query, [req.userId, limit, offset], (err, posts) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(posts);
  });
};

export const getUserPosts = (req: AuthRequest, res: Response) => {
  const { username } = req.params;

  const query = `
    SELECT 
      p.*,
      u.username, u.full_name, u.profile_pic,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
    FROM posts p
    INNER JOIN users u ON p.user_id = u.id
    WHERE u.username = ?
    ORDER BY p.created_at DESC
  `;

  db.all(query, [req.userId, username], (err, posts) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(posts);
  });
};

export const getPost = (req: AuthRequest, res: Response) => {
  const { postId } = req.params;

  const query = `
    SELECT 
      p.*,
      u.username, u.full_name, u.profile_pic,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
    FROM posts p
    INNER JOIN users u ON p.user_id = u.id
    WHERE p.id = ?
  `;

  db.get(query, [req.userId, postId], (err, post) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }
    res.json(post);
  });
};

export const deletePost = (req: AuthRequest, res: Response) => {
  const { postId } = req.params;

  db.get('SELECT user_id FROM posts WHERE id = ?', [postId], (err, post: any) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }
    if (post.user_id !== req.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this post' });
    }

    db.run('DELETE FROM posts WHERE id = ?', [postId], function (err) {
      if (err) {
        return res.status(500).json({ error: 'Error deleting post' });
      }
      res.json({ message: 'Post deleted successfully' });
    });
  });
};

export const likePost = (req: AuthRequest, res: Response) => {
  const { postId } = req.params;

  db.run('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [postId, req.userId], function (err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'Post already liked' });
      }
      return res.status(500).json({ error: 'Server error' });
    }

    // Create notification
    db.get('SELECT user_id FROM posts WHERE id = ?', [postId], (err, post: any) => {
      if (!err && post && post.user_id !== req.userId) {
        db.run(
          'INSERT INTO notifications (user_id, type, content, related_user_id, related_post_id) VALUES (?, ?, ?, ?, ?)',
          [post.user_id, 'like', 'liked your post', req.userId, postId],
          () => {}
        );
      }
    });

    res.json({ message: 'Post liked successfully' });
  });
};

export const unlikePost = (req: AuthRequest, res: Response) => {
  const { postId } = req.params;

  db.run('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [postId, req.userId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (this.changes === 0) {
      return res.status(400).json({ error: 'Post not liked' });
    }
    res.json({ message: 'Post unliked successfully' });
  });
};

export const addComment = (req: AuthRequest, res: Response) => {
  const { postId } = req.params;
  const { text } = req.body;

  if (!text) {
    return res.status(400).json({ error: 'Comment text is required' });
  }

  db.run('INSERT INTO comments (post_id, user_id, text) VALUES (?, ?, ?)', [postId, req.userId, text], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Error adding comment' });
    }

    // Create notification
    db.get('SELECT user_id FROM posts WHERE id = ?', [postId], (err, post: any) => {
      if (!err && post && post.user_id !== req.userId) {
        db.run(
          'INSERT INTO notifications (user_id, type, content, related_user_id, related_post_id) VALUES (?, ?, ?, ?, ?)',
          [post.user_id, 'comment', 'commented on your post', req.userId, postId],
          () => {}
        );
      }
    });

    const query = `
      SELECT c.*, u.username, u.full_name, u.profile_pic
      FROM comments c
      INNER JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `;

    db.get(query, [this.lastID], (err, comment) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching comment' });
      }
      res.status(201).json(comment);
    });
  });
};

export const getComments = (req: AuthRequest, res: Response) => {
  const { postId } = req.params;

  const query = `
    SELECT c.*, u.username, u.full_name, u.profile_pic
    FROM comments c
    INNER JOIN users u ON c.user_id = u.id
    WHERE c.post_id = ?
    ORDER BY c.created_at DESC
  `;

  db.all(query, [postId], (err, comments) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(comments);
  });
};

export const deleteComment = (req: AuthRequest, res: Response) => {
  const { commentId } = req.params;

  db.get('SELECT user_id FROM comments WHERE id = ?', [commentId], (err, comment: any) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }
    if (comment.user_id !== req.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this comment' });
    }

    db.run('DELETE FROM comments WHERE id = ?', [commentId], function (err) {
      if (err) {
        return res.status(500).json({ error: 'Error deleting comment' });
      }
      res.json({ message: 'Comment deleted successfully' });
    });
  });
};
