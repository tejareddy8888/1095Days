Build a solid MVP (Minimum Viable Product) for a workout tracker to use Polar H10 Heart Rate Monitor and provide me VO2 max, calories. 

Focus on the Core Loop: Plan -> Record -> Review. 
This MVP shouldn't try to be a coach; it should be a digital replacement for the "pen and paper" notebook that athletes love and should be able to hold history of workouts and reps, weights, duration, distance, heart rate, calories, VO2 max.


1. Flexible Workout Builder

Before the gym, the user needs to set a plan.

Exercise Database: A searchable list of movements (Strength, Cardio, Bodyweight).

Custom Exercises: Allow users to add their own moves if they aren't in your library.

Template Saving: The ability to save a "Leg Day" or "Swim Drill" routine so they don't have to rebuild it every time.

2. The "Active Session" Interface

This is the most critical screen. It must be clean and easy to use with "gym brain."

Log Sets, Reps, and Weight: Quick-entry fields for every set.

Rest Timer: An automated pop-up timer that triggers the moment a set is marked "complete."

Previous Lift Reference: Small text showing what the user lifted last time for that specific exercise (this drives "Progressive Overload").

Plate Calculator: A simple tool that tells the user which plates to put on the bar to reach a specific weight.

3. Basic Cardio Integration

Since you mentioned cycling and sprints, the MVP needs a way to handle non-lifting data.

Manual Entry for Duration/Distance: A simple toggle to switch a "set" from Reps/Weight to Time/Distance.

RPE (Rate of Perceived Exertion): A 1–10 slider at the end of the workout to track how hard the session felt.

In this, it should be able to fetch heart rate from Polar H10 and provide VO2 max, calories.

4. Progress Visualization

Users need to see that their work is paying off.

Volume Tracking: A basic chart showing total weight moved or total distance covered over time.

Personal Records (PRs): Automatic badges or highlights when a user hits a "Best" in weight, reps, or time.

History Log: A simple calendar view or list to scroll through previous workouts.

5. Data Reliability

Auto-Save: Ensure the session isn't lost if the app crashes or the phone dies mid-workout.

Offline Functionality: Most gyms and pools have terrible reception; the app must work 100% without a data connection.

The MVP Feature Summary Table

Feature	Why it's in the MVP
Templates	Saves the user time before they start.
Rest Timer	Keeps the workout on track without leaving the app.
History/PRs	Provides the "reward" and motivation to return.
Simple Logging	Replaces the notebook with less friction than paper.


NOTE: for Polar H10 Sensor integration, please use this guidelines here: 
https://github.com/polarofficial/polar-ble-sdk
https://github.com/polarofficial/create-mobile-app-for-polar-sensors

EXCLUDE:
- AUTHENTICATION 
- SOCIAL LOGIN OR ANY LOGIN 
- CLOUD SYNC



