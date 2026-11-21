import axios from 'axios';

const scheduleApi = axios.create({
  baseURL: 'http://localhost:5000/api',
});

export async function fetchScheduleMetadata() {
  const response = await scheduleApi.get('/meta');
  return response.data;
}

export async function fetchClasses() {
  const response = await scheduleApi.get('/classes');
  return response.data;
}

export async function createClass(classPayload) {
  const response = await scheduleApi.post('/classes', classPayload);
  return response.data;
}

export async function deleteClass(classId) {
  const response = await scheduleApi.delete(`/classes/${classId}`);
  return response.data;
}

export async function createResource(resourceType, name) {
  const response = await scheduleApi.post(`/${resourceType}`, { name });
  return response.data;
}

export async function deleteResource(resourceType, id) {
  const response = await scheduleApi.delete(`/${resourceType}/${id}`);
  return response.data;
}

export default scheduleApi;