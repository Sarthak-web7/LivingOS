import { useState, useEffect } from "react";

// Starting values for the form; reused to clear it after a goal is added.
const EMPTY_FORM = {
  goal: '',
  status: 'pending',
  deadline: '',
};

export default function Popup() {
  //goal format: goal description, current status, deadline
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [goals, setGoals] = useState([]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const newGoal = {
      id: crypto.randomUUID(),
      ...formData,
    };

    setGoals((prev) => [...prev, newGoal]);
    setFormData(EMPTY_FORM);
  };

  return (
    <>
      <form onSubmit={handleSubmit}>

        <label htmlFor="goal">Goal Description</label>
        <input type="text" id="goal" name="goal" placeholder="complete advanced react" onChange={handleChange} value={formData.goal} required />
        <br />

        <label htmlFor="status">Current Status</label>
        <select id="status" name="status" onChange={handleChange} value={formData.status}>
          <option value="pending">Pending</option>
          <option value="in progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
        <br />

        <label htmlFor="deadline">Deadline</label>
        <input type="date" id="deadline" name="deadline" onChange={handleChange} value={formData.deadline} required />
        <br />

        <button type="submit">Add Goal</button>

      </form>
    </>
  );
}