import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { db } from '../config/database';

export const getNotifications = (req: AuthRequest, res: Response) => {
  const query = `
    SELECT 
      n.*,
      u.username, u.full_name, u.profile_pic
    FROM notifications n
    LEFT JOIN users u ON n.related_user_id = u.id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC
    LIMIT 50
  `;

  db.all(query, [req.userId], (err, notifications) => {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json(notifications);
  });
};

export const markAsRead = (req: AuthRequest, res: Response) => {
  const { notificationId } = req.params;

  db.run('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?', [notificationId, req.userId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json({ message: 'Notification marked as read' });
  });
};

export const markAllAsRead = (req: AuthRequest, res: Response) => {
  db.run('UPDATE notifications SET read = 1 WHERE user_id = ?', [req.userId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    res.json({ message: 'All notifications marked as read' });
  });
};

export const deleteNotification = (req: AuthRequest, res: Response) => {
  const { notificationId } = req.params;

  db.run('DELETE FROM notifications WHERE id = ? AND user_id = ?', [notificationId, req.userId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Server error' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json({ message: 'Notification deleted successfully' });
  });
};
