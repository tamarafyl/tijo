import { useState } from 'react';

const INITIAL_FORM = {
  title: '',
  instructorId: '',
  roomId: '',
  groupId: '',
  startTime: '',
  endTime: '',
  maxCapacity: 20,
};

function SelectWithActions({
  label,
  name,
  value,
  placeholder,
  addPlaceholder,
  options,
  onChange,
  onAddOption,
  onDeleteOption,
  isBusy,
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');

  async function handleConfirmAdd() {
    const trimmed = newName.trim();
    if (!trimmed) {
      return;
    }

    const createdId = await onAddOption(trimmed);
    if (createdId) {
      onChange({ target: { name, value: String(createdId) } });
      setNewName('');
      setIsAdding(false);
    }
  }

  async function handleDeleteSelected() {
    if (!value) {
      return;
    }

    const wasDeleted = await onDeleteOption(Number(value));
    if (wasDeleted) {
      onChange({ target: { name, value: '' } });
    }
  }

  return (
    <div className="field-group">
      <label htmlFor={name}>{label}</label>

      <div className="select-action-row">
        <select
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          required
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn-icon btn-plus"
          title={`Add ${label.toLowerCase()}`}
          aria-label={`Add ${label.toLowerCase()}`}
          onClick={() => setIsAdding((prev) => !prev)}
          disabled={isBusy}
        >
          +
        </button>

        <button
          type="button"
          className="btn-icon btn-minus"
          title={`Remove selected ${label.toLowerCase()}`}
          aria-label={`Remove selected ${label.toLowerCase()}`}
          onClick={handleDeleteSelected}
          disabled={!value || isBusy}
        >
          -
        </button>
      </div>

      {isAdding && (
        <div className="inline-add-box">
          <input
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={addPlaceholder}
          />
          <button
            type="button"
            className="btn-inline-save"
            onClick={handleConfirmAdd}
            disabled={isBusy}
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}

export default function ClassForm({
  metadata,
  onSubmitClass,
  onAddResource,
  onDeleteResource,
  isSubmitting,
  isManagingResource,
}) {
  const [formState, setFormState] = useState(INITIAL_FORM);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const wasCreated = await onSubmitClass({
      title: formState.title,
      instructorId: Number(formState.instructorId),
      roomId: Number(formState.roomId),
      groupId: Number(formState.groupId),
      startTime: formState.startTime,
      endTime: formState.endTime,
      maxCapacity: Number(formState.maxCapacity),
    });

    if (wasCreated) {
      setFormState(INITIAL_FORM);
    }
  }

  return (
    <section className="card" aria-label="Create class form">
      <h2>Add Class & Check Conflicts</h2>

      <form onSubmit={handleSubmit} className="class-form">
        <div className="field-group">
          <label htmlFor="title">Class Title</label>
          <input
            id="title"
            type="text"
            name="title"
            value={formState.title}
            onChange={handleChange}
            placeholder="e.g. Morning Yoga"
            required
          />
        </div>

        <SelectWithActions
          label="Instructor"
          name="instructorId"
          value={formState.instructorId}
          placeholder="Select instructor"
          addPlaceholder="New instructor name..."
          options={metadata.instructors}
          onChange={handleChange}
          onAddOption={(name) => onAddResource('instructors', name)}
          onDeleteOption={(id) => onDeleteResource('instructors', id)}
          isBusy={isManagingResource}
        />

        <SelectWithActions
          label="Room"
          name="roomId"
          value={formState.roomId}
          placeholder="Select room"
          addPlaceholder="New room name..."
          options={metadata.rooms}
          onChange={handleChange}
          onAddOption={(name) => onAddResource('rooms', name)}
          onDeleteOption={(id) => onDeleteResource('rooms', id)}
          isBusy={isManagingResource}
        />

        <SelectWithActions
          label="Group"
          name="groupId"
          value={formState.groupId}
          placeholder="Select group"
          addPlaceholder="New group name..."
          options={metadata.groups}
          onChange={handleChange}
          onAddOption={(name) => onAddResource('groups', name)}
          onDeleteOption={(id) => onDeleteResource('groups', id)}
          isBusy={isManagingResource}
        />

        <div className="time-row">
          <div className="field-group">
            <label htmlFor="startTime">Start Time</label>
            <input
              id="startTime"
              type="datetime-local"
              name="startTime"
              value={formState.startTime}
              onChange={handleChange}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="endTime">End Time</label>
            <input
              id="endTime"
              type="datetime-local"
              name="endTime"
              value={formState.endTime}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="maxCapacity">Max Capacity</label>
          <input
            id="maxCapacity"
            type="number"
            name="maxCapacity"
            min="1"
            value={formState.maxCapacity}
            onChange={handleChange}
            required
          />
        </div>

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Checking...' : 'Create Class'}
        </button>
      </form>
    </section>
  );
}