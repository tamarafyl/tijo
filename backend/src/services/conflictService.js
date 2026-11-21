function parseDateValue(value) {
  if (value instanceof Date) {
    return value;
  }
  return new Date(value);
}

function validateClassInput(payload) {
  const {
    title,
    instructorId,
    roomId,
    groupId,
    startTime,
    endTime,
    maxCapacity,
  } = payload;

  if (!title || typeof title !== 'string' || !title.trim()) {
    return { valid: false, error: 'Class title is required.' };
  }

  const ids = [instructorId, roomId, groupId].map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return { valid: false, error: 'Valid instructor, room, and group IDs are required.' };
  }

  const capacity = Number(maxCapacity);
  if (!Number.isInteger(capacity) || capacity <= 0) {
    return { valid: false, error: 'Max capacity must be a positive integer.' };
  }

  const start = parseDateValue(startTime);
  const end = parseDateValue(endTime);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { valid: false, error: 'Valid start and end timestamps are required.' };
  }

  if (end <= start) {
    return { valid: false, error: 'End time must be later than start time.' };
  }

  return {
    valid: true,
    data: {
      title: title.trim(),
      instructorId: ids[0],
      roomId: ids[1],
      groupId: ids[2],
      startTime: start,
      endTime: end,
      maxCapacity: capacity,
    },
  };
}

function hasTimeOverlap(startA, endA, startB, endB) {
  const aStart = parseDateValue(startA).getTime();
  const aEnd = parseDateValue(endA).getTime();
  const bStart = parseDateValue(startB).getTime();
  const bEnd = parseDateValue(endB).getTime();

  if ([aStart, aEnd, bStart, bEnd].some(Number.isNaN)) {
    return false;
  }

  return aStart < bEnd && aEnd > bStart;
}

function getConflictTypes(newClass, existingClass) {
  const conflicts = [];

  if (Number(existingClass.instructor_id) === Number(newClass.instructorId)) {
    conflicts.push('instructor');
  }
  if (Number(existingClass.room_id) === Number(newClass.roomId)) {
    conflicts.push('room');
  }
  if (Number(existingClass.group_id) === Number(newClass.groupId)) {
    conflicts.push('group');
  }

  return conflicts;
}

function findScheduleConflicts(newClass, existingClasses) {
  return existingClasses
    .filter((existing) =>
      hasTimeOverlap(
        newClass.startTime,
        newClass.endTime,
        existing.start_time,
        existing.end_time
      )
    )
    .map((existing) => {
      const reasons = getConflictTypes(newClass, existing);
      if (reasons.length === 0) {
        return null;
      }

      return {
        classId: existing.id,
        classTitle: existing.title || 'Scheduled class',
        instructorName: existing.instructor_name || null,
        roomName: existing.room_name || null,
        groupName: existing.group_name || null,
        startTime: existing.start_time,
        endTime: existing.end_time,
        reasons,
      };
    })
    .filter(Boolean);
}

module.exports = {
  validateClassInput,
  hasTimeOverlap,
  getConflictTypes,
  findScheduleConflicts,
};