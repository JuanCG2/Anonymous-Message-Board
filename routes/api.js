'use strict';
const Thread = require('../models/Board');

module.exports = function (app) {

  // ─── THREADS ────────────────────────────────────────────────────────────────

  app.route('/api/threads/:board')

    // POST: create a new thread
    .post(async function (req, res) {
      try {
        const board = req.params.board;
        const { text, delete_password } = req.body;

        if (!text || !delete_password) {
          return res.status(400).send('text and delete_password are required');
        }

        const now = new Date();
        const thread = new Thread({
          board,
          text,
          delete_password,
          created_on: now,
          bumped_on: now,
          reported: false,
          replies: []
        });

        const saved = await thread.save();
        return res.json(saved);
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    })

    // GET: 10 most recent bumped threads, 3 most recent replies each
    .get(async function (req, res) {
      try {
        const board = req.params.board;

        const threads = await Thread.find({ board })
          .sort({ bumped_on: -1 })
          .limit(10)
          .lean();

        const result = threads.map(thread => {
          // Sort replies by created_on desc and take only 3
          const replies = (thread.replies || [])
            .sort((a, b) => new Date(b.created_on) - new Date(a.created_on))
            .slice(0, 3)
            .map(({ _id, text, created_on }) => ({ _id, text, created_on }));

          return {
            _id: thread._id,
            text: thread.text,
            created_on: thread.created_on,
            bumped_on: thread.bumped_on,
            replies,
            replycount: (thread.replies || []).length
          };
        });

        return res.json(result);
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    })

    // DELETE: delete a thread by id + password
    .delete(async function (req, res) {
      try {
        const { thread_id, delete_password } = req.body;

        const thread = await Thread.findById(thread_id);
        if (!thread) return res.send('thread not found');

        if (thread.delete_password !== delete_password) {
          return res.send('incorrect password');
        }

        await Thread.findByIdAndDelete(thread_id);
        return res.send('success');
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    })

    // PUT: report a thread
    .put(async function (req, res) {
      try {
        const { thread_id } = req.body;

        await Thread.findByIdAndUpdate(thread_id, { reported: true });
        return res.send('reported');
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    });

  // ─── REPLIES ─────────────────────────────────────────────────────────────────

  app.route('/api/replies/:board')

    // POST: create a new reply
    .post(async function (req, res) {
      try {
        const board = req.params.board;
        const { thread_id, text, delete_password } = req.body;

        if (!text || !delete_password || !thread_id) {
          return res.status(400).send('thread_id, text and delete_password are required');
        }

        const now = new Date();
        const reply = {
          text,
          delete_password,
          created_on: now,
          reported: false
        };

        await Thread.findByIdAndUpdate(thread_id, {
          $push: { replies: reply },
          bumped_on: now
        });

        const updated = await Thread.findById(thread_id).lean();
        return res.json(updated);
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    })

    // GET: full thread with all replies (no reported/delete_password)
    .get(async function (req, res) {
      try {
        const { thread_id } = req.query;

        const thread = await Thread.findById(thread_id).lean();
        if (!thread) return res.status(404).send('thread not found');

        const replies = (thread.replies || []).map(({ _id, text, created_on }) => ({
          _id,
          text,
          created_on
        }));

        return res.json({
          _id: thread._id,
          text: thread.text,
          created_on: thread.created_on,
          bumped_on: thread.bumped_on,
          replies
        });
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    })

    // DELETE: delete a reply (set text to [deleted])
    .delete(async function (req, res) {
      try {
        const { thread_id, reply_id, delete_password } = req.body;

        const thread = await Thread.findById(thread_id);
        if (!thread) return res.send('thread not found');

        const reply = thread.replies.id(reply_id);
        if (!reply) return res.send('reply not found');

        if (reply.delete_password !== delete_password) {
          return res.send('incorrect password');
        }

        reply.text = '[deleted]';
        await thread.save();
        return res.send('success');
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    })

    // PUT: report a reply
    .put(async function (req, res) {
      try {
        const { thread_id, reply_id } = req.body;

        await Thread.findOneAndUpdate(
          { _id: thread_id, 'replies._id': reply_id },
          { $set: { 'replies.$.reported': true } }
        );

        return res.send('reported');
      } catch (err) {
        console.error(err);
        return res.status(500).send('Server error');
      }
    });
};