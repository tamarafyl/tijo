export default function ScheduleTable({
  classes,
  onDeleteClass,
  deletingClassId,
}) {
  return (
    <section className="card" aria-label="Scheduled classes">
      <h2>Scheduled Classes</h2>

      {!classes.length ? (
        <p className="empty-state">No classes scheduled yet.</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Instructor</th>
                <th>Room</th>
                <th>Group</th>
                <th>Start</th>
                <th>End</th>
                <th>Capacity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.title}</strong></td>
                  <td>{item.instructor_name}</td>
                  <td><span className="badge">{item.room_name}</span></td>
                  <td>{item.group_name}</td>
                  <td>{new Date(item.start_time).toLocaleString()}</td>
                  <td>{new Date(item.end_time).toLocaleString()}</td>
                  <td>{item.max_capacity}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-delete"
                      onClick={() => onDeleteClass(item.id)}
                      disabled={deletingClassId === item.id}
                    >
                      {deletingClassId === item.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}