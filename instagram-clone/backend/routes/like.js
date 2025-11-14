const express = require('express');
const router = express.Router();
const likeController = require('../controllers/likeController');
const auth = require('../middleware/auth');

router.post('/:postId', auth, likeController.likePost);
router.delete('/:postId', auth, likeController.unlikePost);
router.get('/:postId', auth, likeController.getPostLikes);

module.exports = router;
