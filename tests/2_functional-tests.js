'use strict';

const chaiHttp = require('chai-http');
const chai = require('chai');
const assert = chai.assert;
const server = require('../server');

chai.use(chaiHttp);

// ─── Shared state across tests ────────────────────────────────────────────────
let testThreadId;
let testReplyId;
const BOARD = 'testboard';
const THREAD_PASSWORD = 'threadpass123';
const REPLY_PASSWORD = 'replypass123';

suite('Functional Tests', function () {
  this.timeout(10000);

  // ─── THREADS ────────────────────────────────────────────────────────────────

  test('1. Creating a new thread: POST /api/threads/{board}', function (done) {
    chai.request(server)
      .post(`/api/threads/${BOARD}`)
      .send({ text: 'Test thread', delete_password: THREAD_PASSWORD })
      .end(function (err, res) {
        // Redirects to /b/:board/ on success
        assert.equal(res.status, 200);
        done();
      });
  });

  test('2. Viewing the 10 most recent threads with 3 replies each: GET /api/threads/{board}', function (done) {
    chai.request(server)
      .get(`/api/threads/${BOARD}`)
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.isArray(res.body);
        assert.isAtMost(res.body.length, 10);

        const thread = res.body[0];
        assert.property(thread, '_id');
        assert.property(thread, 'text');
        assert.property(thread, 'created_on');
        assert.property(thread, 'bumped_on');
        assert.property(thread, 'replies');
        assert.isAtMost(thread.replies.length, 3);

        // Must NOT expose sensitive fields
        assert.notProperty(thread, 'reported');
        assert.notProperty(thread, 'delete_password');

        // Save thread id for later tests
        testThreadId = thread._id;
        done();
      });
  });

  test('3. Deleting a thread with the incorrect password: DELETE /api/threads/{board}', function (done) {
    chai.request(server)
      .delete(`/api/threads/${BOARD}`)
      .send({ thread_id: testThreadId, delete_password: 'wrongpassword' })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.equal(res.text, 'incorrect password');
        done();
      });
  });

  test('4. Reporting a thread: PUT /api/threads/{board}', function (done) {
    chai.request(server)
      .put(`/api/threads/${BOARD}`)
      .send({ thread_id: testThreadId })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.equal(res.text, 'reported');
        done();
      });
  });

  // ─── REPLIES ────────────────────────────────────────────────────────────────

  test('5. Creating a new reply: POST /api/replies/{board}', function (done) {
    chai.request(server)
      .post(`/api/replies/${BOARD}`)
      .send({
        thread_id: testThreadId,
        text: 'Test reply',
        delete_password: REPLY_PASSWORD
      })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        done();
      });
  });

  test('6. Viewing a single thread with all replies: GET /api/replies/{board}', function (done) {
    chai.request(server)
      .get(`/api/replies/${BOARD}`)
      .query({ thread_id: testThreadId })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.property(res.body, '_id');
        assert.property(res.body, 'text');
        assert.property(res.body, 'created_on');
        assert.property(res.body, 'bumped_on');
        assert.property(res.body, 'replies');
        assert.isArray(res.body.replies);
        assert.isAbove(res.body.replies.length, 0);

        // Must NOT expose sensitive fields on thread
        assert.notProperty(res.body, 'reported');
        assert.notProperty(res.body, 'delete_password');

        // Must NOT expose sensitive fields on replies
        const reply = res.body.replies[0];
        assert.notProperty(reply, 'reported');
        assert.notProperty(reply, 'delete_password');

        // Save reply id for later tests
        testReplyId = reply._id;
        done();
      });
  });

  test('7. Deleting a reply with the incorrect password: DELETE /api/replies/{board}', function (done) {
    chai.request(server)
      .delete(`/api/replies/${BOARD}`)
      .send({
        thread_id: testThreadId,
        reply_id: testReplyId,
        delete_password: 'wrongpassword'
      })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.equal(res.text, 'incorrect password');
        done();
      });
  });

  test('8. Reporting a reply: PUT /api/replies/{board}', function (done) {
    chai.request(server)
      .put(`/api/replies/${BOARD}`)
      .send({ thread_id: testThreadId, reply_id: testReplyId })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.equal(res.text, 'reported');
        done();
      });
  });

  test('9. Deleting a reply with the correct password: DELETE /api/replies/{board}', function (done) {
    chai.request(server)
      .delete(`/api/replies/${BOARD}`)
      .send({
        thread_id: testThreadId,
        reply_id: testReplyId,
        delete_password: REPLY_PASSWORD
      })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.equal(res.text, 'success');
        done();
      });
  });

  test('10. Deleting a thread with the correct password: DELETE /api/threads/{board}', function (done) {
    chai.request(server)
      .delete(`/api/threads/${BOARD}`)
      .send({ thread_id: testThreadId, delete_password: THREAD_PASSWORD })
      .end(function (err, res) {
        assert.equal(res.status, 200);
        assert.equal(res.text, 'success');
        done();
      });
  });
});