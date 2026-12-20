jest.mock('../src/db', () => ({
  query: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/server');
const pool = require('../src/db');

function buildClassRequest(overrides = {}) {
  return {
    title: 'Morning Yoga',
    instructorId: 1,
    roomId: 2,
    groupId: 3,
    startTime: '2026-12-21T10:00:00.000Z',
    endTime: '2026-12-21T11:00:00.000Z',
    maxCapacity: 12,
    ...overrides,
  };
}

describe('Schedule API - integration tests', () => {
  beforeEach(() => {
    pool.query.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('GET /api/meta returns instructors, rooms, and groups', async () => {
    const instructors = [{ id: 1, name: 'Anna Nowak' }];
    const rooms = [{ id: 2, name: 'Studio A' }];
    const groups = [{ id: 3, name: 'Group 1' }];
    pool.query
      .mockResolvedValueOnce({ rows: instructors })
      .mockResolvedValueOnce({ rows: rooms })
      .mockResolvedValueOnce({ rows: groups });

    const response = await request(app).get('/api/meta');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ instructors, rooms, groups });
    expect(pool.query).toHaveBeenCalledTimes(3);
  });

  test('GET /api/meta returns 500 when database fails', async () => {
    pool.query.mockRejectedValue(new Error('Database connection error'));

    const response = await request(app).get('/api/meta');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: 'Failed to fetch schedule metadata.',
    });
  });

  test('GET /api/classes returns 200 with list of classes', async () => {
    const classes = [
      {
        id: 10,
        title: 'Morning Yoga',
        instructor_id: 1,
        room_id: 2,
        group_id: 3,
        start_time: '2026-12-21T10:00:00.000Z',
        end_time: '2026-12-21T11:00:00.000Z',
        max_capacity: 12,
        instructor_name: 'Anna Nowak',
        room_name: 'Studio A',
        group_name: 'Group 1',
      },
    ];
    pool.query.mockResolvedValueOnce({ rows: classes });

    const response = await request(app).get('/api/classes');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(classes);
  });

  test('POST /api/classes returns 201 and saves custom maxCapacity value', async () => {
    const payload = buildClassRequest({ maxCapacity: 12 });
    const createdRow = {
      id: 10,
      title: 'Morning Yoga',
      instructor_id: 1,
      room_id: 2,
      group_id: 3,
      start_time: '2026-12-21T10:00:00.000Z',
      end_time: '2026-12-21T11:00:00.000Z',
      max_capacity: 12,
    };
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [createdRow] });

    const response = await request(app).post('/api/classes').send(payload);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      message: 'Class created successfully.',
      class: createdRow,
    });
    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(pool.query.mock.calls[1][1][6]).toBe(12);
  });

  test('POST /api/classes returns 400 without querying DB when input is invalid', async () => {
    const payload = buildClassRequest({ maxCapacity: -5 });

    const response = await request(app).post('/api/classes').send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Max capacity must be a positive integer.',
    });
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('POST /api/classes returns 409 when instructor and room conflict', async () => {
    const payload = buildClassRequest();
    const existingClass = {
      id: 5,
      title: 'Pilates',
      instructor_id: 1,
      room_id: 2,
      group_id: 99,
      instructor_name: 'Anna Nowak',
      room_name: 'Studio A',
      group_name: 'Group B',
      start_time: '2026-12-21T10:30:00.000Z',
      end_time: '2026-12-21T11:30:00.000Z',
    };
    pool.query.mockResolvedValueOnce({ rows: [existingClass] });

    const response = await request(app).post('/api/classes').send(payload);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Schedule conflict detected.');
    expect(response.body.details).toBe(
      'Conflict on: instructor (Anna Nowak), room (Studio A) with "Pilates".'
    );
    expect(response.body.conflicts[0].reasons).toEqual(['instructor', 'room']);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  test('POST /api/classes returns 201 for adjacent back-to-back slot', async () => {
    const payload = buildClassRequest({
      startTime: '2026-12-21T11:00:00.000Z',
      endTime: '2026-12-21T12:00:00.000Z',
      maxCapacity: 18,
    });
    const existingClass = {
      id: 5,
      title: 'Morning Yoga',
      instructor_id: 1,
      room_id: 2,
      group_id: 3,
      start_time: '2026-12-21T10:00:00.000Z',
      end_time: '2026-12-21T11:00:00.000Z',
    };
    pool.query
      .mockResolvedValueOnce({ rows: [existingClass] })
      .mockResolvedValueOnce({ rows: [{ id: 11, max_capacity: 18 }] });

    const response = await request(app).post('/api/classes').send(payload);

    expect(response.status).toBe(201);
    expect(response.body.class.max_capacity).toBe(18);
    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  test('POST /api/classes returns 400 when referenced resource does not exist (23503)', async () => {
    const payload = buildClassRequest();
    const foreignKeyError = Object.assign(new Error('FK violation'), {
      code: '23503',
    });
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(foreignKeyError);

    const response = await request(app).post('/api/classes').send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Referenced instructor, room, or group does not exist.',
    });
  });

  test('DELETE /api/classes/:id returns 200 when class is deleted', async () => {
    const deletedRow = { id: 5, title: 'Morning Yoga' };
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [deletedRow] });

    const response = await request(app).delete('/api/classes/5');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      message: 'Class deleted successfully.',
      deletedClass: deletedRow,
    });
    expect(pool.query).toHaveBeenCalledWith(
      'DELETE FROM classes WHERE id = $1 RETURNING id, title;',
      [5]
    );
  });

  test('DELETE /api/classes/:id returns 400 for non-numeric ID', async () => {
    const invalidId = 'abc';

    const response = await request(app).delete(`/api/classes/${invalidId}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Valid class ID is required.' });
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('DELETE /api/classes/:id returns 404 when class is not found', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await request(app).delete('/api/classes/999');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Class not found.' });
  });

  test('POST /api/instructors returns 201 and trims instructor name', async () => {
    const createdItem = { id: 7, name: 'Jan Kowalski' };
    pool.query.mockResolvedValueOnce({ rows: [createdItem] });

    const response = await request(app)
      .post('/api/instructors')
      .send({ name: '  Jan Kowalski  ' });

    
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      message: 'Instructor added successfully.',
      item: createdItem,
    });
    expect(pool.query).toHaveBeenCalledWith(
      'INSERT INTO instructors (name) VALUES ($1) RETURNING id, name;',
      ['Jan Kowalski']
    );
  });

  test('POST /api/rooms returns 400 when room name is blank', async () => {
    const payload = { name: '   ' };

    const response = await request(app).post('/api/rooms').send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Room name is required.' });
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('DELETE /api/groups/:id returns 404 when group does not exist', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await request(app).delete('/api/groups/999');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Group not found.' });
  });
});