const {
  validateClassInput,
  hasTimeOverlap,
  getConflictTypes,
  findScheduleConflicts,
} = require('../src/services/conflictService');

function buildValidPayload(overrides = {}) {
  return {
    title: 'Morning Yoga',
    instructorId: 1,
    roomId: 2,
    groupId: 3,
    startTime: '2026-12-21T10:00:00.000Z',
    endTime: '2026-12-21T11:00:00.000Z',
    maxCapacity: 25,
    ...overrides,
  };
}

describe('conflictService - unit tests', () => {
  describe('validateClassInput', () => {
    test('returns normalized data and preserves custom maxCapacity', () => {
      const payload = buildValidPayload({
        title: '  Morning Yoga  ',
        instructorId: '1',
        roomId: '2',
        groupId: '3',
        maxCapacity: '15',
      });

      const result = validateClassInput(payload);

      expect(result.valid).toBe(true);
      expect(result.data.title).toBe('Morning Yoga');
      expect(result.data.instructorId).toBe(1);
      expect(result.data.roomId).toBe(2);
      expect(result.data.groupId).toBe(3);
      expect(result.data.maxCapacity).toBe(15);
      expect(result.data.startTime).toBeInstanceOf(Date);
      expect(result.data.endTime).toBeInstanceOf(Date);
    });

    test('rejects empty or whitespace-only title', () => {
      const payload = buildValidPayload({ title: '   ' });

      const result = validateClassInput(payload);

      expect(result).toEqual({
        valid: false,
        error: 'Class title is required.',
      });
    });

    test('rejects non-positive resource IDs', () => {
      const payload = buildValidPayload({ roomId: 0 });

      const result = validateClassInput(payload);

      expect(result).toEqual({
        valid: false,
        error: 'Valid instructor, room, and group IDs are required.',
      });
    });

    test('rejects zero or negative maxCapacity', () => {
      const payload = buildValidPayload({ maxCapacity: 0 });

      const result = validateClassInput(payload);

      expect(result).toEqual({
        valid: false,
        error: 'Max capacity must be a positive integer.',
      });
    });

    test('rejects invalid timestamps', () => {
      const payload = buildValidPayload({ startTime: 'invalid-date' });

      const result = validateClassInput(payload);

      expect(result).toEqual({
        valid: false,
        error: 'Valid start and end timestamps are required.',
      });
    });

    test('rejects endTime equal to or earlier than startTime', () => {
      const payload = buildValidPayload({
        startTime: '2026-12-21T10:00:00.000Z',
        endTime: '2026-12-21T10:00:00.000Z',
      });

      const result = validateClassInput(payload);

      expect(result).toEqual({
        valid: false,
        error: 'End time must be later than start time.',
      });
    });
  });

  describe('hasTimeOverlap', () => {
    test('returns true for partially overlapping time ranges', () => {
      const startA = '2026-12-21T10:00:00.000Z';
      const endA = '2026-12-21T11:30:00.000Z';
      const startB = '2026-12-21T11:00:00.000Z';
      const endB = '2026-12-21T12:30:00.000Z';

      const overlaps = hasTimeOverlap(startA, endA, startB, endB);

      expect(overlaps).toBe(true);
    });

    test('returns true when one range is fully contained within another', () => {
      const outerStart = '2026-12-21T10:00:00.000Z';
      const outerEnd = '2026-12-21T14:00:00.000Z';
      const innerStart = '2026-12-21T11:00:00.000Z';
      const innerEnd = '2026-12-21T12:00:00.000Z';

      const overlaps = hasTimeOverlap(outerStart, outerEnd, innerStart, innerEnd);

      expect(overlaps).toBe(true);
    });

    test('returns false for adjacent back-to-back time ranges', () => {
      const startA = '2026-12-21T10:00:00.000Z';
      const endA = '2026-12-21T11:00:00.000Z';
      const startB = '2026-12-21T11:00:00.000Z';
      const endB = '2026-12-21T12:00:00.000Z';

      const overlaps = hasTimeOverlap(startA, endA, startB, endB);

      expect(overlaps).toBe(false);
    });

    test('returns false when any timestamp is invalid', () => {
      const startA = 'not-a-date';
      const endA = '2026-12-21T11:00:00.000Z';
      const startB = '2026-12-21T10:00:00.000Z';
      const endB = '2026-12-21T12:00:00.000Z';

      const overlaps = hasTimeOverlap(startA, endA, startB, endB);

      expect(overlaps).toBe(false);
    });
  });

  describe('getConflictTypes', () => {
    test('returns instructor when only instructor matches', () => {
      const newClass = { instructorId: 1, roomId: 2, groupId: 3 };
      const existingClass = { instructor_id: 1, room_id: 9, group_id: 8 };

      const conflictTypes = getConflictTypes(newClass, existingClass);

      expect(conflictTypes).toEqual(['instructor']);
    });

    test('returns all three reasons when instructor, room, and group match', () => {
      const newClass = { instructorId: 1, roomId: 2, groupId: 3 };
      const existingClass = { instructor_id: 1, room_id: 2, group_id: 3 };

      const conflictTypes = getConflictTypes(newClass, existingClass);

      expect(conflictTypes).toEqual(['instructor', 'room', 'group']);
    });
  });

  describe('findScheduleConflicts', () => {
    test('returns formatted conflict details for overlapping shared resource', () => {
      const newClass = buildValidPayload({
        instructorId: 1,
        roomId: 2,
        groupId: 3,
      });
      const existingClasses = [
        {
          id: 42,
          title: 'Pilates',
          instructor_id: 9,
          room_id: 2,
          group_id: 8,
          instructor_name: 'Anna Nowak',
          room_name: 'Studio A',
          group_name: 'Group B',
          start_time: '2026-12-21T10:30:00.000Z',
          end_time: '2026-12-21T11:30:00.000Z',
        },
      ];

      const conflicts = findScheduleConflicts(newClass, existingClasses);

      expect(conflicts).toEqual([
        {
          classId: 42,
          classTitle: 'Pilates',
          instructorName: 'Anna Nowak',
          roomName: 'Studio A',
          groupName: 'Group B',
          startTime: '2026-12-21T10:30:00.000Z',
          endTime: '2026-12-21T11:30:00.000Z',
          reasons: ['room'],
        },
      ]);
    });

    test('ignores overlapping classes without shared resources and adjacent classes with shared resources', () => {
      const newClass = buildValidPayload();
      const existingClasses = [
        {
          id: 1,
          title: 'Crossfit',
          instructor_id: 9,
          room_id: 8,
          group_id: 7,
          start_time: '2026-12-21T10:15:00.000Z',
          end_time: '2026-12-21T11:15:00.000Z',
        },
        {
          id: 2,
          title: 'Stretching',
          instructor_id: 1,
          room_id: 2,
          group_id: 3,
          start_time: '2026-12-21T11:00:00.000Z',
          end_time: '2026-12-21T12:00:00.000Z',
        },
      ];

      const conflicts = findScheduleConflicts(newClass, existingClasses);

      expect(conflicts).toEqual([]);
    });
  });
});