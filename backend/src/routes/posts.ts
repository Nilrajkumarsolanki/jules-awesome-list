import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { upload } from '../middleware/upload';
import {
  createPost,
  getFeed,
  getExplorePosts,
  getUserPosts,
  getPost,
  deletePost,
  likePost,
  unlikePost,
  addComment,
  getComments,
  deleteComment
} from '../controllers/postController';

const router = express.Router();

router.post('/', authenticateToken, upload.single('image'), createPost);
router.get('/feed', authenticateToken, getFeed);
router.get('/explore', authenticateToken, getExplorePosts);
router.get('/user/:username', authenticateToken, getUserPosts);
router.get('/:postId', authenticateToken, getPost);
router.delete('/:postId', authenticateToken, deletePost);
router.post('/:postId/like', authenticateToken, likePost);
router.delete('/:postId/unlike', authenticateToken, unlikePost);
router.post('/:postId/comments', authenticateToken, addComment);
router.get('/:postId/comments', authenticateToken, getComments);
router.delete('/comments/:commentId', authenticateToken, deleteComment);

export default router;
