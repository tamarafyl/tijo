import { useEffect, useState } from 'react';
import ClassForm from './components/ClassForm';
import ScheduleTable from './components/ScheduleTable';
import {
  createClass,
  createResource,
  deleteClass,
  deleteResource,
  fetchClasses,
  fetchScheduleMetadata,
} from './services/scheduleApi';

export default function App() {
  const [classes, setClasses] = useState([]);
  const [metadata, setMetadata] = useState({
    instructors: [],
    rooms: [],
    groups: [],
  });
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingClassId, setDeletingClassId] = useState(null);
  const [isManagingResource, setIsManagingResource] = useState(false);

  async function loadScheduleData() {
    try {
      const [classesData, metaData] = await Promise.all([
        fetchClasses(),
        fetchScheduleMetadata(),
      ]);
      setClasses(classesData);
      setMetadata(metaData);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Failed to load schedule data from server.',
      });
    }
  }

  useEffect(() => {
    loadScheduleData();
  }, []);

  async function handleCreateClass(payload) {
    setIsSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await createClass(payload);
      setFeedback({
        type: 'success',
        message: response.message || 'Class created successfully.',
      });
      await loadScheduleData();
      return true;
    } catch (error) {
      const apiError = error.response?.data;
      const details = apiError?.details ? ` ${apiError.details}` : '';
      setFeedback({
        type: 'error',
        message: `${apiError?.error || 'Failed to create class.'}${details}`,
      });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteClass(classId) {
    setDeletingClassId(classId);
    setFeedback({ type: '', message: '' });

    try {
      const response = await deleteClass(classId);
      setFeedback({
        type: 'success',
        message: response.message || 'Class deleted successfully.',
      });
      await loadScheduleData();
    } catch (error) {
      const apiError = error.response?.data;
      setFeedback({
        type: 'error',
        message: apiError?.error || 'Failed to delete class.',
      });
    } finally {
      setDeletingClassId(null);
    }
  }

  async function handleAddResource(resourceType, name) {
    setIsManagingResource(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await createResource(resourceType, name);
      setFeedback({
        type: 'success',
        message: response.message || 'Item added successfully.',
      });
      await loadScheduleData();
      return response.item?.id || null;
    } catch (error) {
      const apiError = error.response?.data;
      setFeedback({
        type: 'error',
        message: apiError?.error || 'Failed to add item.',
      });
      return null;
    } finally {
      setIsManagingResource(false);
    }
  }

  async function handleDeleteResource(resourceType, id) {
    setIsManagingResource(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await deleteResource(resourceType, id);
      setFeedback({
        type: 'success',
        message: response.message || 'Item deleted successfully.',
      });
      await loadScheduleData();
      return true;
    } catch (error) {
      const apiError = error.response?.data;
      setFeedback({
        type: 'error',
        message: apiError?.error || 'Failed to delete item.',
      });
      return false;
    } finally {
      setIsManagingResource(false);
    }
  }

  return (
    <main className="container">
      <header className="page-header">
        <div>
          <h1>Sport Class Schedule & Conflict Detector</h1>
          <p>Plan sports classes and prevent overlapping instructor, room, or group slots.</p>
        </div>
      </header>

      {feedback.message && (
        <div className={`alert alert-${feedback.type}`} role="alert">
          {feedback.message}
        </div>
      )}

      <div className="workspace-grid">
        <ClassForm
          metadata={metadata}
          onSubmitClass={handleCreateClass}
          onAddResource={handleAddResource}
          onDeleteResource={handleDeleteResource}
          isSubmitting={isSubmitting}
          isManagingResource={isManagingResource}
        />

        <ScheduleTable
          classes={classes}
          onDeleteClass={handleDeleteClass}
          deletingClassId={deletingClassId}
        />
      </div>
    </main>
  );
}