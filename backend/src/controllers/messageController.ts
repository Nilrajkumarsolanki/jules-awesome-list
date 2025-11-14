import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { db } from '../config/database';

export const sendMessage = (req: AuthRequest, res: Response) => {
  const { receiverId, text } = req.body;

  if (!receiverId || !text) {
    return res.status(400).json({ error: 'Receiver ID and message text are required' });
  }

  db.run('INSERT INTO messages (sender_id, receiver_id, text) VALUES (?, ?, ?)', [req.userId, receiverId, text], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Error sending message' });
    }

    const query = `
      SELECT m.*, 
        sender.username as sender_username, sender.profile_pic as sender_profile_pic,
        receiver.username as receiver_username, receiver.profile_pic as receiver_profile_pic
      FROM messages m
      INNER JOIN users sender ON m.sender_id = sender.id
      INNER JOIN users receiver ON m.receiver_id = receiver.id
      WHERE m.id = ?
    `;

    db.get(query, [this.lastID], (err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching message' });
      }
      res.status(201).json(message);
    });
  });
};

export const getConversations = (req: AuthRequest, res: Response) => {
  const query = `
    SELECT DISTINCT
      CASE 
        WHEN m.sender_id = ? THEN m.receiver_id
        ELSE m.sender_id
      END as user_id,
      u.username, u.full_name, u.profile_pic,
      (SELECT text FROM messages 
       WHERE (sender_id = ? AND receiver_id = u.id) OR (sender_id = u.id AND receiver_id = ?)
       ORDER BY created_at DESC LIMIT 1) as last_message,
      (SELECT created_at FROM messages 
       WHERE (sender_id = ? AND receiver_id = u.id) OR (sender_id = u.id AND receiver_id = ?)
       ORDER BY created_at DESC LIMIT 1) as last_message_time,
      (SELECT COUNT(*) FROM messages 
       WHERE sender_id = u.id AND receiver_id = ? AND read = 0) as unread_count
    FROM messages m
    INNER JOIN users u ON u.id = CASE 
      WHEN m.sender_id = ? THEN m.receiver_id
      ELSE m.sender_id
    END
    WHERE m.sender_id = ? OR m.receiver_id = ?
    ORDER BY last_message_time DESC
  `;

  db.all(query, [req.userId, req.userId, req.userId, req.userId, req.userId, req.userId, req.userId, req.userId, req.userId], (err, conversations) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(conversations);
  });
};

export const getMessages = (req: AuthRequest, res: Response) => {
  const { userId } = req.params;

  const query = `
    SELECT m.*, 
      sender.username as sender_username, sender.profile_pic as sender_profile_pic
    FROM messages m
    INNER JOIN users sender ON m.sender_id = sender.id
    WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
    ORDER BY m.created_at ASC
  `;

  db.all(query, [req.userId, userId, userId, req.userId], (err, messages) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }

    // Mark messages as read
    db.run('UPDATE messages SET read = 1 WHERE sender_id = ? AND receiver_id = ? AND read = 0', [userId, req.userId], () => {});

    res.json(messages);
  });
};

export const markAsRead = (req: AuthRequest, res: Response) => {
  const { userId } = req.params;

  db.run('UPDATE messages SET read = 1 WHERE sender_id = ? AND receiver_id = ?', [userId, req.userId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json({ message: 'Messages marked as read' });
  });
};
