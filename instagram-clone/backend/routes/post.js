const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/', auth, upload.single('image'), postController.createPost);
router.get('/feed', auth, postController.getFeed);
router.get('/:id', auth, postController.getPost);
router.delete('/:id', auth, postController.deletePost);

module.exports = router;
