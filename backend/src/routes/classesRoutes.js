const express = require('express');
const pool = require('../db');
const {
  validateClassInput,
  findScheduleConflicts,
} = require('../services/conflictService');

const router = express.Router();

router.get('/meta', async (req, res) => {
  try {
    const [instructors, rooms, groups] = await Promise.all([
      pool.query('SELECT id, name FROM instructors ORDER BY name ASC'),
      pool.query('SELECT id, name FROM rooms ORDER BY name ASC'),
      pool.query('SELECT id, name FROM groups ORDER BY name ASC'),
    ]);

    res.json({
      instructors: instructors.rows,
      rooms: rooms.rows,
      groups: groups.rows,
    });
  } catch (err) {
    console.error('Failed to fetch metadata:', err);
    res.status(500).json({ error: 'Failed to fetch schedule metadata.' });
  }
});

router.get('/classes', async (req, res) => {
  try {
    const query = `
      SELECT
        c.id,
        c.title,
        c.instructor_id,
        c.room_id,
        c.group_id,
        c.start_time,
        c.end_time,
        c.max_capacity,
        i.name AS instructor_name,
        r.name AS room_name,
        g.name AS group_name
      FROM classes c
      LEFT JOIN instructors i ON c.instructor_id = i.id
      LEFT JOIN rooms r ON c.room_id = r.id
      LEFT JOIN groups g ON c.group_id = g.id
      ORDER BY c.start_time ASC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Failed to fetch classes:', err);
    res.status(500).json({ error: 'Failed to fetch classes.' });
  }
});

router.post('/classes', async (req, res) => {
  const validation = validateClassInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const classData = validation.data;

  try {
    const existingQuery = `
      SELECT
        c.id,
        c.title,
        c.instructor_id,
        c.room_id,
        c.group_id,
        c.start_time,
        c.end_time,
        i.name AS instructor_name,
        r.name AS room_name,
        g.name AS group_name
      FROM classes c
      LEFT JOIN instructors i ON c.instructor_id = i.id
      LEFT JOIN rooms r ON c.room_id = r.id
      LEFT JOIN groups g ON c.group_id = g.id
    `;
    const existingResult = await pool.query(existingQuery);

    const conflicts = findScheduleConflicts(classData, existingResult.rows);
    if (conflicts.length > 0) {
      const conflictMessages = conflicts.map((item) => {
        const labels = item.reasons.map((reason) => {
          if (reason === 'instructor') {
            return `instructor (${item.instructorName || 'assigned'})`;
          }
          if (reason === 'room') {
            return `room (${item.roomName || 'assigned'})`;
          }
          return `group (${item.groupName || 'assigned'})`;
        });
        return `${labels.join(', ')} with "${item.classTitle}"`;
      });

      return res.status(409).json({
        error: 'Schedule conflict detected.',
        details: `Conflict on: ${conflictMessages.join('; ')}.`,
        conflicts,
      });
    }

    const insertQuery = `
      INSERT INTO classes (
        title, instructor_id, room_id, group_id, start_time, end_time, max_capacity
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;

    const created = await pool.query(insertQuery, [
      classData.title,
      classData.instructorId,
      classData.roomId,
      classData.groupId,
      classData.startTime,
      classData.endTime,
      classData.maxCapacity,
    ]);

    res.status(201).json({
      message: 'Class created successfully.',
      class: created.rows[0],
    });
  } catch (err) {
    console.error('Failed to create class:', err);
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Referenced instructor, room, or group does not exist.' });
    }
    res.status(500).json({ error: 'Failed to create class.' });
  }
});

router.delete('/classes/:id', async (req, res) => {
  const classId = Number(req.params.id);

  if (!Number.isInteger(classId) || classId <= 0) {
    return res.status(400).json({ error: 'Valid class ID is required.' });
  }

  try {
    const deleted = await pool.query(
      'DELETE FROM classes WHERE id = $1 RETURNING id, title;',
      [classId]
    );

    if (deleted.rowCount === 0) {
      return res.status(404).json({ error: 'Class not found.' });
    }

    return res.status(200).json({
      message: 'Class deleted successfully.',
      deletedClass: deleted.rows[0],
    });
  } catch (err) {
    console.error('Failed to delete class:', err);
    return res.status(500).json({ error: 'Failed to delete class.' });
  }
});

function createResourceHandlers(tableName, singularLabel) {
  return {
    create: async (req, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (!name) {
        return res.status(400).json({ error: `${singularLabel} name is required.` });
      }

      try {
        const result = await pool.query(
          `INSERT INTO ${tableName} (name) VALUES ($1) RETURNING id, name;`,
          [name]
        );
        return res.status(201).json({
          message: `${singularLabel} added successfully.`,
          item: result.rows[0],
        });
      } catch (err) {
        console.error(`Failed to create ${singularLabel.toLowerCase()}:`, err);
        return res.status(500).json({ error: `Failed to add ${singularLabel.toLowerCase()}.` });
      }
    },

    remove: async (req, res) => {
      const itemId = Number(req.params.id);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        return res.status(400).json({ error: `Valid ${singularLabel.toLowerCase()} ID is required.` });
      }

      try {
        const deleted = await pool.query(
          `DELETE FROM ${tableName} WHERE id = $1 RETURNING id, name;`,
          [itemId]
        );

        if (deleted.rowCount === 0) {
          return res.status(404).json({ error: `${singularLabel} not found.` });
        }

        return res.status(200).json({
          message: `${singularLabel} and related classes deleted successfully.`,
          deletedItem: deleted.rows[0],
        });
      } catch (err) {
        console.error(`Failed to delete ${singularLabel.toLowerCase()}:`, err);
        return res.status(500).json({ error: `Failed to delete ${singularLabel.toLowerCase()}.` });
      }
    },
  };
}

const instructorHandlers = createResourceHandlers('instructors', 'Instructor');
const roomHandlers = createResourceHandlers('rooms', 'Room');
const groupHandlers = createResourceHandlers('groups', 'Group');

router.post('/instructors', instructorHandlers.create);
router.delete('/instructors/:id', instructorHandlers.remove);

router.post('/rooms', roomHandlers.create);
router.delete('/rooms/:id', roomHandlers.remove);

router.post('/groups', groupHandlers.create);
router.delete('/groups/:id', groupHandlers.remove);

module.exports = router;