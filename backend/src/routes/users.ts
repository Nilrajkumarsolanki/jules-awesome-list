import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { upload } from '../middleware/upload';
import {
  getProfile,
  updateProfile,
  searchUsers,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing
} from '../controllers/userController';

const router = express.Router();

router.get('/search', authenticateToken, searchUsers);
router.get('/:username', authenticateToken, getProfile);
router.put('/profile', authenticateToken, upload.single('profile_pic'), updateProfile);
router.post('/:userId/follow', authenticateToken, followUser);
router.delete('/:userId/unfollow', authenticateToken, unfollowUser);
router.get('/:username/followers', authenticateToken, getFollowers);
router.get('/:username/following', authenticateToken, getFollowing);

export default router;
