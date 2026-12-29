// src/services/tracker/hobby-templates.ts
// FORAY Universal Hobby Tracking Engine — Master Activity Template Catalog
// Provides safe, extensible, and versioned tracking templates across all 28+ activities.

import type {
  HobbyTemplate,
  HobbyCategory,
  TrackingMode,
} from '../../types/hobby-session';

export const TEMPLATE_VERSION = 2;

export const BUILT_IN_TEMPLATES: HobbyTemplate[] = [
  // ───────────────────────────────────────────────────────────────────────────
  // 1. GPS Live Tracking (Outdoor & Sports)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'running',
    hobbyName: 'Running',
    category: 'sports',
    icon: 'walk-outline',
    color: '#00E676',
    recommendedMode: 'gps',
    supportedModes: ['gps', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track route, pace, distance, elevation, and estimated calories',
    defaultTitleTemplate: '{timeOfDay} Run',
    metricDefinitions: [
      { key: 'distance_km', label: 'Distance', unit: 'km', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Duration', unit: 's', aggregation: 'sum' },
      { key: 'avg_pace', label: 'Pace', unit: '/km', aggregation: 'avg' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
      { key: 'elevation_gain_meters', label: 'Elevation', unit: 'm', aggregation: 'sum' },
    ],
    fields: [
      { key: 'terrain', label: 'Terrain', type: 'select', options: ['Road', 'Trail', 'Track', 'Treadmill'], defaultValue: 'Road' },
      { key: 'shoes', label: 'Shoes / Gear', type: 'text', placeholder: 'e.g. Nike Pegasus 40' },
    ],
  },
  {
    id: 'cycling',
    hobbyName: 'Cycling',
    category: 'sports',
    icon: 'bicycle-outline',
    color: '#38BDF8',
    recommendedMode: 'gps',
    supportedModes: ['gps', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track bike route, speed, distance, and elevation gain',
    defaultTitleTemplate: '{timeOfDay} Ride',
    metricDefinitions: [
      { key: 'distance_km', label: 'Distance', unit: 'km', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Duration', unit: 's', aggregation: 'sum' },
      { key: 'avg_speed_kmh', label: 'Avg Speed', unit: 'km/h', aggregation: 'avg' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
      { key: 'elevation_gain_meters', label: 'Elevation', unit: 'm', aggregation: 'sum' },
    ],
    fields: [
      { key: 'bike_type', label: 'Bike Type', type: 'select', options: ['Road', 'Gravel', 'MTB', 'Commuter', 'Indoor Trainer'], defaultValue: 'Road' },
    ],
  },
  {
    id: 'walking',
    hobbyName: 'Walking',
    category: 'lifestyle',
    icon: 'footsteps-outline',
    color: '#A78BFA',
    recommendedMode: 'gps',
    supportedModes: ['gps', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record daily walks, distance, pace, and estimated calories',
    defaultTitleTemplate: '{timeOfDay} Walk',
    metricDefinitions: [
      { key: 'distance_km', label: 'Distance', unit: 'km', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Duration', unit: 's', aggregation: 'sum' },
      { key: 'avg_pace', label: 'Pace', unit: '/km', aggregation: 'avg' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'purpose', label: 'Purpose', type: 'select', options: ['Daily Fitness', 'Commute', 'Dog Walk', 'Nature Walk'], defaultValue: 'Daily Fitness' },
    ],
  },
  {
    id: 'hiking',
    hobbyName: 'Hiking',
    category: 'outdoor',
    icon: 'compass-outline',
    color: '#F59E0B',
    recommendedMode: 'gps',
    supportedModes: ['gps', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Explore nature trails, hill climbs, and outdoor summits',
    defaultTitleTemplate: '{timeOfDay} Hike',
    metricDefinitions: [
      { key: 'distance_km', label: 'Distance', unit: 'km', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Duration', unit: 's', aggregation: 'sum' },
      { key: 'elevation_gain_meters', label: 'Elevation Gain', unit: 'm', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'trail_name', label: 'Trail / Summit', type: 'text', placeholder: 'e.g. Nandi Hills Trail' },
      { key: 'difficulty', label: 'Difficulty', type: 'select', options: ['Easy', 'Moderate', 'Challenging', 'Strenuous'], defaultValue: 'Moderate' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Strength & Conditioning (Gym)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'gym',
    hobbyName: 'Gym / Strength',
    category: 'fitness',
    icon: 'barbell-outline',
    color: '#EF4444',
    recommendedMode: 'structured_metrics',
    supportedModes: ['structured_metrics', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Log weightlifting exercises, sets, reps, and total workout volume',
    defaultTitleTemplate: '{timeOfDay} Gym Session',
    metricDefinitions: [
      { key: 'total_volume_kg', label: 'Total Volume', unit: 'kg', aggregation: 'sum', isPrimary: true },
      { key: 'total_sets', label: 'Completed Sets', unit: 'sets', aggregation: 'sum' },
      { key: 'duration_seconds', label: 'Workout Duration', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'muscle_group', label: 'Focus Area', type: 'select', options: ['Push (Chest/Shoulders/Triceps)', 'Pull (Back/Biceps)', 'Legs / Lower', 'Full Body', 'Core & Mobility'], defaultValue: 'Full Body' },
      { key: 'sets_table', label: 'Workout Sets', type: 'sets_table' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Water Sports (Swimming)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'swimming',
    hobbyName: 'Swimming',
    category: 'sports',
    icon: 'water-outline',
    color: '#06B6D4',
    recommendedMode: 'structured_metrics',
    supportedModes: ['structured_metrics', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record laps, swimming stroke, and pool lengths',
    defaultTitleTemplate: '{timeOfDay} Swim',
    metricDefinitions: [
      { key: 'distance_meters', label: 'Distance', unit: 'm', aggregation: 'sum', isPrimary: true },
      { key: 'laps', label: 'Laps', unit: 'laps', aggregation: 'sum' },
      { key: 'duration_seconds', label: 'Duration', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'pool_length_meters', label: 'Pool Length', type: 'select', options: ['25m', '50m (Olympic)', 'Open Water'], defaultValue: '25m' },
      { key: 'primary_stroke', label: 'Primary Stroke', type: 'select', options: ['Freestyle', 'Breaststroke', 'Backstroke', 'Butterfly', 'Mixed Medley'], defaultValue: 'Freestyle' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Reading & Learning
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'reading',
    hobbyName: 'Reading',
    category: 'learning',
    icon: 'book-outline',
    color: '#8B5CF6',
    recommendedMode: 'structured_metrics',
    supportedModes: ['structured_metrics', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track books, reading duration, and pages read',
    defaultTitleTemplate: 'Reading: {book_title}',
    metricDefinitions: [
      { key: 'pages_read', label: 'Pages Read', unit: 'pages', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Reading Time', unit: 's', aggregation: 'sum' },
      { key: 'reading_speed', label: 'Reading Speed', unit: 'pages/hr', aggregation: 'avg' },
    ],
    fields: [
      { key: 'book_title', label: 'Book Title', type: 'text', required: true, placeholder: 'e.g. Atomic Habits' },
      { key: 'author', label: 'Author', type: 'text', placeholder: 'e.g. James Clear' },
      { key: 'start_page', label: 'Start Page', type: 'number', placeholder: '1' },
      { key: 'end_page', label: 'End Page', type: 'number', placeholder: '25' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Racket & Net Sports (Badminton, Tennis, Table Tennis, Volleyball)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'badminton',
    hobbyName: 'Badminton',
    category: 'sports',
    icon: 'tennisball-outline',
    color: '#F43F5E',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record badminton singles or doubles match scores and duration',
    defaultTitleTemplate: 'Badminton Match vs {opponent_name}',
    metricDefinitions: [
      { key: 'matches_played', label: 'Matches', unit: 'match', aggregation: 'count', isPrimary: true },
      { key: 'duration_seconds', label: 'Playing Time', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'match_type', label: 'Format', type: 'select', options: ['Singles', 'Doubles', 'Drills & Practice'], defaultValue: 'Singles' },
      { key: 'opponent_name', label: 'Opponent(s)', type: 'text', placeholder: 'e.g. Rohan & Vivek' },
      { key: 'score_us', label: 'Our Score', type: 'number', placeholder: '21' },
      { key: 'score_them', label: 'Their Score', type: 'number', placeholder: '19' },
      { key: 'outcome', label: 'Result', type: 'select', options: ['Win', 'Loss', 'Draw', 'Friendly/Casual'], defaultValue: 'Friendly/Casual' },
    ],
  },
  {
    id: 'tennis',
    hobbyName: 'Tennis',
    category: 'sports',
    icon: 'baseball-outline',
    color: '#EAB308',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record set scores, tiebreaks, court surface, and match time',
    defaultTitleTemplate: 'Tennis Match vs {opponent_name}',
    metricDefinitions: [
      { key: 'matches_played', label: 'Matches', unit: 'match', aggregation: 'count', isPrimary: true },
      { key: 'duration_seconds', label: 'Court Time', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'surface', label: 'Court Surface', type: 'select', options: ['Hard Court', 'Clay', 'Grass', 'Synthetic'], defaultValue: 'Hard Court' },
      { key: 'opponent_name', label: 'Opponent', type: 'text', placeholder: 'e.g. Vikram' },
      { key: 'score_summary', label: 'Sets Score', type: 'text', placeholder: '6-4, 4-6, 7-6' },
      { key: 'outcome', label: 'Outcome', type: 'select', options: ['Win', 'Loss', 'Practice / Hitting'], defaultValue: 'Win' },
    ],
  },
  {
    id: 'table_tennis',
    hobbyName: 'Table Tennis',
    category: 'sports',
    icon: 'disc-outline',
    color: '#06B6D4',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track fast-paced table tennis games, rallies, and sets',
    defaultTitleTemplate: 'Table Tennis vs {opponent_name}',
    metricDefinitions: [
      { key: 'matches_played', label: 'Games', unit: 'game', aggregation: 'count', isPrimary: true },
      { key: 'duration_seconds', label: 'Playing Time', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'opponent_name', label: 'Opponent', type: 'text', placeholder: 'e.g. Arjun' },
      { key: 'score_us', label: 'Our Score', type: 'number', placeholder: '11' },
      { key: 'score_them', label: 'Their Score', type: 'number', placeholder: '9' },
      { key: 'outcome', label: 'Outcome', type: 'select', options: ['Win', 'Loss', 'Rally Practice'], defaultValue: 'Win' },
    ],
  },
  {
    id: 'volleyball',
    hobbyName: 'Volleyball',
    category: 'sports',
    icon: 'football-outline',
    color: '#F97316',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record beach or indoor volleyball sets, aces, and spikes',
    defaultTitleTemplate: 'Volleyball Session',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Match Time', unit: 's', aggregation: 'sum', isPrimary: true },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'format', label: 'Format', type: 'select', options: ['Indoor 6v6', 'Beach 2v2', 'Casual Grass'], defaultValue: 'Indoor 6v6' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Team Field Sports (Football, Basketball, Cricket)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'football',
    hobbyName: 'Football',
    category: 'sports',
    icon: 'football-outline',
    color: '#10B981',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer', 'gps'],
    version: TEMPLATE_VERSION,
    description: 'Log turf 5v5/7v7 or full pitch matches, goals, and results',
    defaultTitleTemplate: 'Football Match',
    metricDefinitions: [
      { key: 'goals_scored', label: 'Goals Scored', unit: 'goals', aggregation: 'sum', isPrimary: true },
      { key: 'assists', label: 'Assists', unit: 'assists', aggregation: 'sum' },
      { key: 'duration_seconds', label: 'Duration', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'format', label: 'Game Format', type: 'select', options: ['5v5 Turf', '7v7 Turf', '11v11 Pitch', 'Futsal'], defaultValue: '5v5 Turf' },
      { key: 'position', label: 'Position Played', type: 'select', options: ['Striker / Forward', 'Midfielder', 'Defender', 'Goalkeeper'], defaultValue: 'Midfielder' },
    ],
  },
  {
    id: 'basketball',
    hobbyName: 'Basketball',
    category: 'sports',
    icon: 'basketball-outline',
    color: '#F59E0B',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track pickup runs, shooting drills, points, and rebounds',
    defaultTitleTemplate: 'Basketball Game',
    metricDefinitions: [
      { key: 'points', label: 'Points Scored', unit: 'pts', aggregation: 'sum', isPrimary: true },
      { key: 'rebounds', label: 'Rebounds', unit: 'reb', aggregation: 'sum' },
      { key: 'assists', label: 'Assists', unit: 'ast', aggregation: 'sum' },
      { key: 'duration_seconds', label: 'Court Time', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'format', label: 'Game Type', type: 'select', options: ['Full Court 5v5', 'Half Court 3v3', 'Shooting Drills', 'King of the Court'], defaultValue: 'Full Court 5v5' },
    ],
  },
  {
    id: 'cricket',
    hobbyName: 'Cricket',
    category: 'sports',
    icon: 'baseball-outline',
    color: '#3B82F6',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record box cricket or turf matches, runs scored, and wickets',
    defaultTitleTemplate: 'Cricket Match',
    metricDefinitions: [
      { key: 'runs', label: 'Runs Scored', unit: 'runs', aggregation: 'sum', isPrimary: true },
      { key: 'wickets', label: 'Wickets Taken', unit: 'wkt', aggregation: 'sum' },
      { key: 'duration_seconds', label: 'Match Time', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'format', label: 'Format', type: 'select', options: ['Box Cricket', 'Turf 8v8', 'Leather Ball T20', 'Net Practice'], defaultValue: 'Box Cricket' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Mind & Body (Yoga, Meditation)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'yoga',
    hobbyName: 'Yoga',
    category: 'fitness',
    icon: 'body-outline',
    color: '#8B5CF6',
    recommendedMode: 'timer',
    supportedModes: ['timer', 'structured_metrics'],
    version: TEMPLATE_VERSION,
    description: 'Track yoga flows, asanas, breathwork, and mindfulness',
    defaultTitleTemplate: '{timeOfDay} Yoga Flow',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Flow Time', unit: 's', aggregation: 'sum', isPrimary: true },
      { key: 'poses_completed', label: 'Poses Practiced', unit: 'poses', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'flow_type', label: 'Style', type: 'select', options: ['Vinyasa Flow', 'Hatha Yoga', 'Ashtanga', 'Yin / Restorative', 'Power Yoga'], defaultValue: 'Vinyasa Flow' },
    ],
  },
  {
    id: 'meditation',
    hobbyName: 'Meditation',
    category: 'lifestyle',
    icon: 'leaf-outline',
    color: '#14B8A6',
    recommendedMode: 'timer',
    supportedModes: ['timer'],
    version: TEMPLATE_VERSION,
    description: 'Cultivate mindfulness, focus, and breathwork consistency',
    defaultTitleTemplate: 'Mindful Session',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Mindful Minutes', unit: 's', aggregation: 'sum', isPrimary: true },
    ],
    fields: [
      { key: 'style', label: 'Technique', type: 'select', options: ['Silent Breath Awareness', 'Vipassana', 'Box Breathing', 'Body Scan', 'Guided Meditation'], defaultValue: 'Silent Breath Awareness' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 8. Combat & Climbing (Boxing, Climbing)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'boxing',
    hobbyName: 'Boxing',
    category: 'fitness',
    icon: 'fitness-outline',
    color: '#EF4444',
    recommendedMode: 'timer',
    supportedModes: ['timer', 'structured_metrics'],
    version: TEMPLATE_VERSION,
    description: 'Track rounds, sparring, heavy bag work, and conditioning',
    defaultTitleTemplate: 'Boxing Session',
    metricDefinitions: [
      { key: 'rounds', label: 'Rounds', unit: 'rounds', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Total Time', unit: 's', aggregation: 'sum' },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'focus', label: 'Focus', type: 'select', options: ['Heavy Bag', 'Pad Work / Mitts', 'Sparring', 'Conditioning / Jump Rope'], defaultValue: 'Heavy Bag' },
    ],
  },
  {
    id: 'climbing',
    hobbyName: 'Climbing',
    category: 'sports',
    icon: 'trail-sign-outline',
    color: '#F97316',
    recommendedMode: 'structured_metrics',
    supportedModes: ['structured_metrics', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Log bouldering sends, top rope routes, and attempts',
    defaultTitleTemplate: 'Climbing Session',
    metricDefinitions: [
      { key: 'tops', label: 'Tops / Sends', unit: 'tops', aggregation: 'sum', isPrimary: true },
      { key: 'attempts', label: 'Attempts', unit: 'attempts', aggregation: 'sum' },
      { key: 'duration_seconds', label: 'Session Time', unit: 's', aggregation: 'sum' },
    ],
    fields: [
      { key: 'discipline', label: 'Discipline', type: 'select', options: ['Bouldering', 'Top Rope', 'Lead Climbing', 'Outdoor Crag'], defaultValue: 'Bouldering' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 9. Creative, Culinary & Tech Arts
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'cooking',
    hobbyName: 'Cooking & Culinary',
    category: 'creative',
    icon: 'restaurant-outline',
    color: '#F59E0B',
    recommendedMode: 'project_progress',
    supportedModes: ['project_progress', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track recipes, cooking stages, active prep, and servings',
    defaultTitleTemplate: 'Culinary: {dish_name}',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Kitchen Time', unit: 's', aggregation: 'sum', isPrimary: true },
      { key: 'servings', label: 'Servings', unit: 'plates', aggregation: 'sum' },
    ],
    fields: [
      { key: 'dish_name', label: 'Recipe / Dish', type: 'text', placeholder: 'e.g. Handmade Sourdough, Pasta Carbonara' },
    ],
  },
  {
    id: 'photography',
    hobbyName: 'Photography',
    category: 'creative',
    icon: 'camera-outline',
    color: '#06B6D4',
    recommendedMode: 'project_progress',
    supportedModes: ['project_progress', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Log photo walks, shots taken, locations, and gear used',
    defaultTitleTemplate: 'Photo Walk at {location}',
    metricDefinitions: [
      { key: 'shots_taken', label: 'Shots Taken', unit: 'photos', aggregation: 'sum', isPrimary: true },
      { key: 'duration_seconds', label: 'Shoot Duration', unit: 's', aggregation: 'sum' },
    ],
    fields: [
      { key: 'location', label: 'Location / Spot', type: 'text', placeholder: 'e.g. Cubbon Park, MG Road' },
      { key: 'lens', label: 'Gear / Lens', type: 'text', placeholder: 'e.g. Sony 35mm f/1.4 GM' },
    ],
  },
  {
    id: 'painting',
    hobbyName: 'Painting',
    category: 'creative',
    icon: 'color-palette-outline',
    color: '#EC4899',
    recommendedMode: 'project_progress',
    supportedModes: ['project_progress', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track artwork progress, canvas mediums, and studio time',
    defaultTitleTemplate: 'Painting Session: {piece_name}',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Studio Time', unit: 's', aggregation: 'sum', isPrimary: true },
    ],
    fields: [
      { key: 'piece_name', label: 'Piece Title', type: 'text', placeholder: 'e.g. Sunset Over Hills' },
      { key: 'medium', label: 'Medium', type: 'select', options: ['Acrylic on Canvas', 'Oil Paint', 'Watercolor', 'Digital Art (Procreate)', 'Gouache'], defaultValue: 'Acrylic on Canvas' },
    ],
  },
  {
    id: 'drawing',
    hobbyName: 'Drawing & Sketching',
    category: 'creative',
    icon: 'brush-outline',
    color: '#FB7185',
    recommendedMode: 'project_progress',
    supportedModes: ['project_progress', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Log sketches, character art, ink drawings, and practice time',
    defaultTitleTemplate: 'Sketching Session',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Sketch Time', unit: 's', aggregation: 'sum', isPrimary: true },
    ],
    fields: [
      { key: 'style', label: 'Style', type: 'select', options: ['Figure Drawing', 'Perspective / Urban Sketch', 'Anime / Character', 'Graphite Portrait', 'Ink & Pen'], defaultValue: 'Figure Drawing' },
    ],
  },
  {
    id: 'music',
    hobbyName: 'Music Practice',
    category: 'music',
    icon: 'musical-notes-outline',
    color: '#EC4899',
    recommendedMode: 'timer',
    supportedModes: ['timer', 'project_progress'],
    version: TEMPLATE_VERSION,
    description: 'Log instrument practice, focus areas, repertoire, and tempo',
    defaultTitleTemplate: '{instrument} Practice Session',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Practice Time', unit: 's', aggregation: 'sum', isPrimary: true },
      { key: 'bpm', label: 'Target Tempo', unit: 'bpm', aggregation: 'max' },
    ],
    fields: [
      { key: 'instrument', label: 'Instrument', type: 'select', options: ['Acoustic Guitar', 'Electric Guitar', 'Piano / Keyboard', 'Drums', 'Violin', 'Vocals', 'Flute', 'Bass', 'Ukulele'], defaultValue: 'Acoustic Guitar' },
      { key: 'pieces_practiced', label: 'Piece / Song Name', type: 'text', placeholder: 'e.g. Canon in D, Hotel California' },
    ],
  },
  {
    id: 'dance',
    hobbyName: 'Dance',
    category: 'creative',
    icon: 'body-outline',
    color: '#F43F5E',
    recommendedMode: 'timer',
    supportedModes: ['timer'],
    version: TEMPLATE_VERSION,
    description: 'Track choreography rehearsals, styles, and dance workouts',
    defaultTitleTemplate: '{timeOfDay} Dance Rehearsal',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Dancing Time', unit: 's', aggregation: 'sum', isPrimary: true },
      { key: 'calories', label: 'Est. Calories', unit: 'kcal', aggregation: 'sum' },
    ],
    fields: [
      { key: 'style', label: 'Style', type: 'select', options: ['Hip Hop', 'Contemporary', 'Salsa / Bachata', 'Classical / Bharatanatyam', 'Freestyle'], defaultValue: 'Hip Hop' },
    ],
  },
  {
    id: 'coding',
    hobbyName: 'Coding & Development',
    category: 'learning',
    icon: 'code-slash-outline',
    color: '#3B82F6',
    recommendedMode: 'project_progress',
    supportedModes: ['project_progress', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track coding sprints, project milestones, and feature progress',
    defaultTitleTemplate: 'Dev Sprint: {project_name}',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Focus Time', unit: 's', aggregation: 'sum', isPrimary: true },
      { key: 'tasks_completed', label: 'Milestones Done', unit: 'tasks', aggregation: 'sum' },
    ],
    fields: [
      { key: 'project_name', label: 'Project Name', type: 'text', required: true, placeholder: 'e.g. Mobile App Engine' },
      { key: 'tech_stack', label: 'Tech Stack', type: 'text', placeholder: 'e.g. React Native, TypeScript' },
    ],
  },
  {
    id: 'gardening',
    hobbyName: 'Gardening & Plants',
    category: 'lifestyle',
    icon: 'flower-outline',
    color: '#10B981',
    recommendedMode: 'project_progress',
    supportedModes: ['project_progress', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Log plant care, watering, propagation, and garden time',
    defaultTitleTemplate: 'Garden Care Session',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Garden Time', unit: 's', aggregation: 'sum', isPrimary: true },
    ],
    fields: [
      { key: 'task', label: 'Task', type: 'select', options: ['Watering & Pruning', 'Repotting & Soil Prep', 'Harvesting', 'Plant Care & Feeding'], defaultValue: 'Watering & Pruning' },
    ],
  },
  {
    id: 'chess',
    hobbyName: 'Chess',
    category: 'learning',
    icon: 'shield-outline',
    color: '#64748B',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track OTB or online chess games, openings, and results',
    defaultTitleTemplate: 'Chess Game vs {opponent_name}',
    metricDefinitions: [
      { key: 'games_played', label: 'Games', unit: 'game', aggregation: 'count', isPrimary: true },
      { key: 'duration_seconds', label: 'Game Time', unit: 's', aggregation: 'sum' },
    ],
    fields: [
      { key: 'time_control', label: 'Time Control', type: 'select', options: ['Blitz (3+2 / 5+0)', 'Rapid (10+0 / 15+10)', 'Classical (30+ / 60+)', 'Casual Untimed'], defaultValue: 'Rapid (10+0 / 15+10)' },
      { key: 'opening', label: 'Opening Played', type: 'text', placeholder: 'e.g. Sicilian Defense, Queen\'s Gambit' },
    ],
  },
  {
    id: 'board_games',
    hobbyName: 'Board Games',
    category: 'lifestyle',
    icon: 'grid-outline',
    color: '#8B5CF6',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Record tabletop gaming nights, board game titles, and winners',
    defaultTitleTemplate: 'Board Game Night: {game_name}',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Playing Time', unit: 's', aggregation: 'sum', isPrimary: true },
    ],
    fields: [
      { key: 'game_name', label: 'Game Title', type: 'text', placeholder: 'e.g. Catan, Wingspan, Ticket to Ride' },
    ],
  },
  {
    id: 'gaming',
    hobbyName: 'Video Games',
    category: 'gaming',
    icon: 'game-controller-outline',
    color: '#6366F1',
    recommendedMode: 'match_result',
    supportedModes: ['match_result', 'timer'],
    version: TEMPLATE_VERSION,
    description: 'Track competitive gaming sessions, ranks, and matches',
    defaultTitleTemplate: 'Gaming Session: {game_title}',
    metricDefinitions: [
      { key: 'matches_played', label: 'Matches', unit: 'match', aggregation: 'count', isPrimary: true },
      { key: 'duration_seconds', label: 'Screen Time', unit: 's', aggregation: 'sum' },
    ],
    fields: [
      { key: 'game_title', label: 'Game Title', type: 'text', placeholder: 'e.g. Valorant, EA FC 24, Apex' },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 10. Universal / Custom Hobby Fallback
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'other_hobby',
    hobbyName: 'General Session',
    category: 'other',
    icon: 'star-outline',
    color: '#94A3B8',
    recommendedMode: 'timer',
    supportedModes: ['timer'],
    version: TEMPLATE_VERSION,
    description: 'Track time, focus notes, and progress for any custom hobby or practice',
    defaultTitleTemplate: '{custom_hobby_name} Session',
    metricDefinitions: [
      { key: 'duration_seconds', label: 'Session Duration', unit: 's', aggregation: 'sum', isPrimary: true },
    ],
    fields: [
      { key: 'custom_hobby_name', label: 'Activity Name', type: 'text', required: true, placeholder: 'e.g. Calligraphy, Woodworking, Skateboarding' },
      { key: 'focus_summary', label: 'Focus & Notes', type: 'text', placeholder: 'What did you work on today?' },
    ],
  },
];

// Alias map for legacy IDs or logger IDs
const ALIAS_MAP: Record<string, string> = {
  gym_workout: 'gym',
  music_practice: 'music',
  cooking_baking: 'cooking',
  art_creative: 'painting',
  ping_pong: 'table_tennis',
  soccer: 'football',
  run: 'running',
  walk: 'walking',
  bike: 'cycling',
  hike: 'hiking',
  swim: 'swimming',
  bouldering: 'climbing',
  drawing_sketching: 'drawing',
};

// Helper to look up template by ID
export function getTemplateById(id: string): HobbyTemplate {
  if (!id) return BUILT_IN_TEMPLATES.find((t) => t.id === 'other_hobby')!;
  const targetId = ALIAS_MAP[id] || id;

  const found = BUILT_IN_TEMPLATES.find((t) => t.id === targetId);
  if (found) return found;

  // If not found in built-ins, return a purpose-built clean template for this activity
  // instead of a generic "Other Hobby"
  const formattedName = id
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const fallback: HobbyTemplate = {
    ...BUILT_IN_TEMPLATES.find((t) => t.id === 'other_hobby')!,
    id,
    hobbyName: formattedName,
    defaultTitleTemplate: `${formattedName} Session`,
  };

  return fallback;
}

// Helper to look up template by Hobby Name (case-insensitive fuzzy match)
export function getTemplateForHobby(hobbyName: string): HobbyTemplate {
  if (!hobbyName) return getTemplateById('other_hobby');
  const clean = hobbyName.trim().toLowerCase();

  const exact = BUILT_IN_TEMPLATES.find(
    (t) => t.hobbyName.toLowerCase() === clean || t.id.toLowerCase() === clean
  );
  if (exact) return exact;

  // Aliases
  if (ALIAS_MAP[clean]) {
    return getTemplateById(ALIAS_MAP[clean]);
  }

  // Fuzzy check
  if (clean.includes('run')) return getTemplateById('running');
  if (clean.includes('cycle') || clean.includes('bike')) return getTemplateById('cycling');
  if (clean.includes('walk')) return getTemplateById('walking');
  if (clean.includes('hike') || clean.includes('trek')) return getTemplateById('hiking');
  if (clean.includes('gym') || clean.includes('lift') || clean.includes('weight') || clean.includes('fitness')) return getTemplateById('gym');
  if (clean.includes('swim')) return getTemplateById('swimming');
  if (clean.includes('badminton')) return getTemplateById('badminton');
  if (clean.includes('table tennis') || clean.includes('ping pong')) return getTemplateById('table_tennis');
  if (clean.includes('tennis')) return getTemplateById('tennis');
  if (clean.includes('football') || clean.includes('soccer')) return getTemplateById('football');
  if (clean.includes('basketball')) return getTemplateById('basketball');
  if (clean.includes('cricket')) return getTemplateById('cricket');
  if (clean.includes('volleyball')) return getTemplateById('volleyball');
  if (clean.includes('yoga') || clean.includes('pilates')) return getTemplateById('yoga');
  if (clean.includes('box')) return getTemplateById('boxing');
  if (clean.includes('climb') || clean.includes('boulder')) return getTemplateById('climbing');
  if (clean.includes('chess')) return getTemplateById('chess');
  if (clean.includes('music') || clean.includes('guitar') || clean.includes('piano') || clean.includes('drum')) return getTemplateById('music');
  if (clean.includes('dance')) return getTemplateById('dance');
  if (clean.includes('read') || clean.includes('book')) return getTemplateById('reading');
  if (clean.includes('code') || clean.includes('program') || clean.includes('dev')) return getTemplateById('coding');
  if (clean.includes('paint')) return getTemplateById('painting');
  if (clean.includes('draw') || clean.includes('sketch')) return getTemplateById('drawing');
  if (clean.includes('photo')) return getTemplateById('photography');
  if (clean.includes('cook') || clean.includes('bake') || clean.includes('recipe')) return getTemplateById('cooking');
  if (clean.includes('garden') || clean.includes('plant')) return getTemplateById('gardening');
  if (clean.includes('board game') || clean.includes('tabletop')) return getTemplateById('board_games');
  if (clean.includes('game') || clean.includes('gaming')) return getTemplateById('gaming');
  if (clean.includes('meditat') || clean.includes('mindful')) return getTemplateById('meditation');

  // Fallback: create dynamic template adapted to this specific hobby name
  const fallback = { ...getTemplateById('other_hobby') };
  fallback.hobbyName = hobbyName;
  fallback.defaultTitleTemplate = `${hobbyName} Session`;
  return fallback;
}

// Search and filter templates
export function searchTemplates(query: string, category?: HobbyCategory): HobbyTemplate[] {
  let list = BUILT_IN_TEMPLATES;
  if (category && category !== 'other') {
    list = list.filter((t) => t.category === category);
  }
  if (!query || !query.trim()) {
    return list;
  }
  const q = query.trim().toLowerCase();
  return list.filter(
    (t) =>
      t.hobbyName.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
  );
}

// Human-friendly title formatter
export function formatSessionTitle(
  template: HobbyTemplate,
  metricsPayload: Record<string, any> = {},
  customTitle?: string
): string {
  if (customTitle && customTitle.trim()) {
    return customTitle.trim();
  }

  const hr = new Date().getHours();
  const timeOfDay = hr < 12 ? 'Morning' : hr < 17 ? 'Afternoon' : 'Evening';

  let title = template.defaultTitleTemplate || '{timeOfDay} {hobbyName}';
  title = title.replace('{timeOfDay}', timeOfDay);
  title = title.replace('{hobbyName}', template.hobbyName);

  for (const [key, val] of Object.entries(metricsPayload)) {
    if (val != null && typeof val !== 'object') {
      title = title.replace(`{${key}}`, String(val));
    }
  }

  // Clean unreplaced {tokens}
  title = title.replace(/\{[a-zA-Z0-9_]+\}/g, '').trim();
  if (!title) {
    title = `${timeOfDay} ${template.hobbyName}`;
  }
  return title;
}
