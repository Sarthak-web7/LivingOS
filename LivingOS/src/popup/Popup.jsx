import { useState, useEffect } from "react";

export default function Popup() {
  //goal format: goal description, current status, deadline
  return (
    <>
      <form>
        <label>Goal Description</label>
        <input type="text" id="goal" name="goal" placeholder="complete advanced react" required />
        <br />
        <label>Current Status</label>
        <select id="status" name="status">
          <option value="pending">Pending</option>
          <option value="in progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
        <br />
        <label>Deadline</label>
        <input type="date" id="deadline" name="deadline" required />
        <br />
        <button type="submit">Add Goal</button>
      </form>
    </>
  );
}