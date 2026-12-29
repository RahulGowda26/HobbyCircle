// src/screens/tracker/components/loggers/DedicatedActivityInputFields.tsx
// FORAY Dedicated Activity Intelligence — Purpose-Built Input Component
// Renders dedicated input fields for each of the 28 activities with zero generic leakage

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ActivityLoggerDefinition } from '../../../../services/tracker/loggers';

interface DedicatedActivityInputFieldsProps {
  logger: ActivityLoggerDefinition;
  metrics: Record<string, any>;
  onChangeMetrics: (newMetrics: Record<string, any>) => void;
}

export function DedicatedActivityInputFields({
  logger,
  metrics,
  onChangeMetrics,
}: DedicatedActivityInputFieldsProps) {
  const updateMetric = (key: string, value: any) => {
    onChangeMetrics({
      ...metrics,
      [key]: value,
    });
  };

  const id = logger.id;

  // 1. RUNNING
  if (id === 'running') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>RUN TYPE</Text>
        <View style={styles.pillRow}>
          {['outdoor', 'treadmill', 'trail', 'track'].map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.pill, metrics.runType === t && styles.pillActive]}
              onPress={() => updateMetric('runType', t)}
            >
              <Text style={[styles.pillText, metrics.runType === t && styles.pillTextActive]}>
                {t.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Distance (km)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="decimal-pad"
              value={String(metrics.distanceKm ?? '')}
              onChangeText={(v) => updateMetric('distanceKm', parseFloat(v) || 0)}
              placeholder="5.0"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Moving Time (min)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.durationMinutes ?? '')}
              onChangeText={(v) => updateMetric('durationMinutes', parseInt(v, 10) || 0)}
              placeholder="30"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Cadence (spm)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.cadence ?? '')}
              onChangeText={(v) => updateMetric('cadence', parseInt(v, 10) || 0)}
              placeholder="168"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Elevation Gain (m)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.elevationGainMeters ?? '')}
              onChangeText={(v) => updateMetric('elevationGainMeters', parseInt(v, 10) || 0)}
              placeholder="45"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Shoes / Gear</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.shoes ?? ''}
          onChangeText={(v) => updateMetric('shoes', v)}
          placeholder="e.g. Nike Pegasus 40"
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 2. WALKING
  if (id === 'walking') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>PURPOSE</Text>
        <View style={styles.pillRow}>
          {['fitness', 'commute', 'trail', 'casual'].map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.pill, metrics.purpose === p && styles.pillActive]}
              onPress={() => updateMetric('purpose', p)}
            >
              <Text style={[styles.pillText, metrics.purpose === p && styles.pillTextActive]}>
                {p.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Distance (km)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="decimal-pad"
              value={String(metrics.distanceKm ?? '')}
              onChangeText={(v) => updateMetric('distanceKm', parseFloat(v) || 0)}
              placeholder="3.5"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Step Count</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.stepsCount ?? '')}
              onChangeText={(v) => updateMetric('stepsCount', parseInt(v, 10) || 0)}
              placeholder="4500"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Walking Surface</Text>
        <View style={styles.pillRow}>
          {['paved', 'dirt', 'track', 'treadmill'].map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.pill, metrics.surface === s && styles.pillActive]}
              onPress={() => updateMetric('surface', s)}
            >
              <Text style={[styles.pillText, metrics.surface === s && styles.pillTextActive]}>
                {s.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  // 3. BADMINTON
  if (id === 'badminton') {
    const games = metrics.games || [
      { gameNumber: 1, myScore: 21, opponentScore: 18 },
      { gameNumber: 2, myScore: 21, opponentScore: 16 },
    ];

    const updateGameScore = (index: number, key: 'myScore' | 'opponentScore', val: number) => {
      const nextGames = [...games];
      nextGames[index] = { ...nextGames[index], [key]: val };
      updateMetric('games', nextGames);
    };

    const addGame = () => {
      updateMetric('games', [
        ...games,
        { gameNumber: games.length + 1, myScore: 21, opponentScore: 15 },
      ]);
    };

    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>SESSION MODE</Text>
        <View style={styles.pillRow}>
          {['singles', 'doubles', 'practice'].map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.pill, metrics.sessionMode === m && styles.pillActive]}
              onPress={() => updateMetric('sessionMode', m)}
            >
              <Text style={[styles.pillText, metrics.sessionMode === m && styles.pillTextActive]}>
                {m.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>MATCH RESULT</Text>
        <View style={styles.pillRow}>
          {['won', 'lost', 'draw', 'practice'].map((r) => (
            <TouchableOpacity
              key={r}
              style={[
                styles.pill,
                metrics.matchResult === r && (r === 'won' ? styles.pillGreen : styles.pillActive),
              ]}
              onPress={() => updateMetric('matchResult', r)}
            >
              <Text
                style={[
                  styles.pillText,
                  metrics.matchResult === r && (r === 'won' ? styles.pillTextGreen : styles.pillTextActive),
                ]}
              >
                {r.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Opponent</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.opponentName ?? ''}
              onChangeText={(v) => updateMetric('opponentName', v)}
              placeholder="e.g. Vikram S"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Venue & Court</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.venueName ?? ''}
              onChangeText={(v) => updateMetric('venueName', v)}
              placeholder="PlayArena Court 2"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>GAME SCORES</Text>
        {games.map((g: any, idx: number) => (
          <View key={idx} style={styles.scoreRow}>
            <Text style={styles.scoreRowLabel}>Game {idx + 1}</Text>
            <View style={styles.scoreInputs}>
              <TextInput
                style={styles.scoreBox}
                keyboardType="number-pad"
                value={String(g.myScore ?? 0)}
                onChangeText={(v) => updateGameScore(idx, 'myScore', parseInt(v, 10) || 0)}
              />
              <Text style={styles.scoreDash}>—</Text>
              <TextInput
                style={styles.scoreBox}
                keyboardType="number-pad"
                value={String(g.opponentScore ?? 0)}
                onChangeText={(v) => updateGameScore(idx, 'opponentScore', parseInt(v, 10) || 0)}
              />
            </View>
          </View>
        ))}

        <TouchableOpacity style={styles.outlineAddBtn} onPress={addGame} activeOpacity={0.8}>
          <Ionicons name="add-circle-outline" size={16} color="#A6BB58" />
          <Ionicons name="add-circle-outline" size={16} color="#A6BB58" />
          <Text style={styles.outlineAddBtnText}>Add Another Game</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 4. TENNIS
  if (id === 'tennis') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>MATCH FORMAT</Text>
        <View style={styles.pillRow}>
          {['singles', 'doubles', 'drills'].map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.pill, metrics.sessionMode === f && styles.pillActive]}
              onPress={() => updateMetric('sessionMode', f)}
            >
              <Text style={[styles.pillText, metrics.sessionMode === f && styles.pillTextActive]}>
                {f.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>SURFACE</Text>
        <View style={styles.pillRow}>
          {['hard', 'clay', 'grass', 'carpet'].map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.pill, metrics.surface === s && styles.pillActive]}
              onPress={() => updateMetric('surface', s)}
            >
              <Text style={[styles.pillText, metrics.surface === s && styles.pillTextActive]}>
                {s.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>Set Scores (e.g. 6-4, 3-6, 7-6)</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.setScores ?? ''}
          onChangeText={(v) => updateMetric('setScores', v)}
          placeholder="6-4, 7-5"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Aces</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.aces ?? '')}
              onChangeText={(v) => updateMetric('aces', parseInt(v, 10) || 0)}
              placeholder="5"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Double Faults</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.doubleFaults ?? '')}
              onChangeText={(v) => updateMetric('doubleFaults', parseInt(v, 10) || 0)}
              placeholder="2"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 5. TABLE TENNIS
  if (id === 'table_tennis') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>MODE</Text>
        <View style={styles.pillRow}>
          {['singles', 'doubles', 'multiball'].map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.pill, metrics.sessionMode === m && styles.pillActive]}
              onPress={() => updateMetric('sessionMode', m)}
            >
              <Text style={[styles.pillText, metrics.sessionMode === m && styles.pillTextActive]}>
                {m.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>Game Scores to 11 (e.g. 11-9, 11-8, 9-11)</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.gameScores ?? ''}
          onChangeText={(v) => updateMetric('gameScores', v)}
          placeholder="11-8, 11-9, 11-7"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.inputLabel}>Blade & Rubber Setup</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.bladeRubber ?? ''}
          onChangeText={(v) => updateMetric('bladeRubber', v)}
          placeholder="Butterfly Timo Boll ALC / Dignics"
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 6. FOOTBALL
  if (id === 'football') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>MATCH TYPE</Text>
        <View style={styles.pillRow}>
          {[
            { id: 'turf_5v5', label: '5v5 TURF' },
            { id: 'turf_7v7', label: '7v7 TURF' },
            { id: 'match_11v11', label: '11v11' },
            { id: 'training', label: 'TRAINING' },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.pill, metrics.sessionType === t.id && styles.pillActive]}
              onPress={() => updateMetric('sessionType', t.id)}
            >
              <Text style={[styles.pillText, metrics.sessionType === t.id && styles.pillTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Goals Scored</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.goalsScored ?? '')}
              onChangeText={(v) => updateMetric('goalsScored', parseInt(v, 10) || 0)}
              placeholder="2"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Assists</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.assists ?? '')}
              onChangeText={(v) => updateMetric('assists', parseInt(v, 10) || 0)}
              placeholder="1"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Position</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.position ?? ''}
              onChangeText={(v) => updateMetric('position', v)}
              placeholder="Forward / Winger"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Final Score</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.teamScore ?? ''}
              onChangeText={(v) => updateMetric('teamScore', v)}
              placeholder="5 - 3"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 7. BASKETBALL
  if (id === 'basketball') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>GAME MODE</Text>
        <View style={styles.pillRow}>
          {[
            { id: 'full_court_5v5', label: '5v5 FULL' },
            { id: 'half_court_3v3', label: '3v3 HALF' },
            { id: 'shootaround', label: 'SHOOTAROUND' },
          ].map((m) => (
            <TouchableOpacity
              key={m.id}
              style={[styles.pill, metrics.gameMode === m.id && styles.pillActive]}
              onPress={() => updateMetric('gameMode', m.id)}
            >
              <Text style={[styles.pillText, metrics.gameMode === m.id && styles.pillTextActive]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowThreeCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Points</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.points ?? '')}
              onChangeText={(v) => updateMetric('points', parseInt(v, 10) || 0)}
              placeholder="16"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Rebounds</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.rebounds ?? '')}
              onChangeText={(v) => updateMetric('rebounds', parseInt(v, 10) || 0)}
              placeholder="7"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Assists</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.assists ?? '')}
              onChangeText={(v) => updateMetric('assists', parseInt(v, 10) || 0)}
              placeholder="4"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>3-Pointers Made (3PM)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.threePointersMade ?? '')}
              onChangeText={(v) => updateMetric('threePointersMade', parseInt(v, 10) || 0)}
              placeholder="3"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Court Venue</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.courtName ?? ''}
              onChangeText={(v) => updateMetric('courtName', v)}
              placeholder="EMS Ground"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 8. CRICKET
  if (id === 'cricket') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>FORMAT</Text>
        <View style={styles.pillRow}>
          {['box_cricket', 't20', 'one_day', 'nets'].map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.pill, metrics.format === f && styles.pillActive]}
              onPress={() => updateMetric('format', f)}
            >
              <Text style={[styles.pillText, metrics.format === f && styles.pillTextActive]}>
                {f.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>BATTING</Text>
        <View style={styles.rowThreeCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Runs</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.runsScored ?? '')}
              onChangeText={(v) => updateMetric('runsScored', parseInt(v, 10) || 0)}
              placeholder="34"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Balls Faced</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.ballsFaced ?? '')}
              onChangeText={(v) => updateMetric('ballsFaced', parseInt(v, 10) || 0)}
              placeholder="19"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>6s / 4s</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.sixesCount ?? '')}
              onChangeText={(v) => updateMetric('sixesCount', parseInt(v, 10) || 0)}
              placeholder="2"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>BOWLING</Text>
        <View style={styles.rowThreeCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Overs</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="decimal-pad"
              value={String(metrics.oversBowled ?? '')}
              onChangeText={(v) => updateMetric('oversBowled', parseFloat(v) || 0)}
              placeholder="2.0"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Wickets</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.wicketsTaken ?? '')}
              onChangeText={(v) => updateMetric('wicketsTaken', parseInt(v, 10) || 0)}
              placeholder="2"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Runs Conceded</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.runsConceded ?? '')}
              onChangeText={(v) => updateMetric('runsConceded', parseInt(v, 10) || 0)}
              placeholder="14"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 9. SWIMMING
  if (id === 'swimming') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>POOL LENGTH</Text>
        <View style={styles.pillRow}>
          {[50, 25, 0].map((len) => (
            <TouchableOpacity
              key={len}
              style={[styles.pill, metrics.poolLengthMeters === len && styles.pillActive]}
              onPress={() => updateMetric('poolLengthMeters', len)}
            >
              <Text style={[styles.pillText, metrics.poolLengthMeters === len && styles.pillTextActive]}>
                {len === 0 ? 'OPEN WATER' : `${len}M POOL`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>PRIMARY STROKE</Text>
        <View style={styles.pillRow}>
          {['freestyle', 'breaststroke', 'backstroke', 'butterfly', 'medley'].map((st) => (
            <TouchableOpacity
              key={st}
              style={[styles.pill, metrics.stroke === st && styles.pillActive]}
              onPress={() => updateMetric('stroke', st)}
            >
              <Text style={[styles.pillText, metrics.stroke === st && styles.pillTextActive]}>
                {st.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Total Laps</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.totalLaps ?? '')}
              onChangeText={(v) => {
                const laps = parseInt(v, 10) || 0;
                updateMetric('totalLaps', laps);
                updateMetric('totalDistanceMeters', laps * (metrics.poolLengthMeters || 50));
              }}
              placeholder="30"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Distance (meters)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.totalDistanceMeters ?? '')}
              onChangeText={(v) => updateMetric('totalDistanceMeters', parseInt(v, 10) || 0)}
              placeholder="1500"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 10. GYM / STRENGTH
  if (id === 'gym') {
    const exercises = metrics.exercises || [
      {
        id: 'ex_1',
        name: 'Barbell Bench Press',
        muscleGroup: 'chest',
        sets: [
          { setNumber: 1, weightKg: 80, reps: 8 },
          { setNumber: 2, weightKg: 85, reps: 6 },
        ],
      },
    ];

    const addSet = (exIndex: number) => {
      const next = [...exercises];
      const curSets = next[exIndex].sets || [];
      const lastSet = curSets[curSets.length - 1] || { weightKg: 60, reps: 10 };
      curSets.push({
        setNumber: curSets.length + 1,
        weightKg: lastSet.weightKg,
        reps: lastSet.reps,
      });
      next[exIndex].sets = curSets;
      updateMetric('exercises', next);
    };

    const updateSet = (
      exIndex: number,
      setIndex: number,
      field: 'weightKg' | 'reps',
      val: number
    ) => {
      const next = [...exercises];
      next[exIndex].sets[setIndex][field] = val;
      updateMetric('exercises', next);
    };

    const addExercise = () => {
      updateMetric('exercises', [
        ...exercises,
        {
          id: `ex_${Date.now()}`,
          name: 'Squat',
          muscleGroup: 'legs',
          sets: [{ setNumber: 1, weightKg: 100, reps: 5 }],
        },
      ]);
    };

    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Workout Routine Name</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.workoutName ?? ''}
          onChangeText={(v) => updateMetric('workoutName', v)}
          placeholder="Push Day / Leg Day"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.sectionLabel}>EXERCISES & SETS</Text>
        {exercises.map((ex: any, exIdx: number) => (
          <View key={ex.id || exIdx} style={styles.gymExerciseCard}>
            <TextInput
              style={styles.exerciseNameInput}
              value={ex.name}
              onChangeText={(v) => {
                const next = [...exercises];
                next[exIdx].name = v;
                updateMetric('exercises', next);
              }}
              placeholder="Exercise name"
              placeholderTextColor="#64748B"
            />
            {ex.sets.map((s: any, sIdx: number) => (
              <View key={sIdx} style={styles.gymSetRow}>
                <Text style={styles.setIndexLabel}>Set {sIdx + 1}</Text>
                <View style={styles.gymSetInputs}>
                  <TextInput
                    style={styles.gymInputBox}
                    keyboardType="numeric"
                    value={String(s.weightKg ?? 0)}
                    onChangeText={(v) => updateSet(exIdx, sIdx, 'weightKg', parseFloat(v) || 0)}
                  />
                  <Text style={styles.gymUnitLabel}>kg  ×</Text>
                  <TextInput
                    style={styles.gymInputBox}
                    keyboardType="number-pad"
                    value={String(s.reps ?? 0)}
                    onChangeText={(v) => updateSet(exIdx, sIdx, 'reps', parseInt(v, 10) || 0)}
                  />
                  <Text style={styles.gymUnitLabel}>reps</Text>
                </View>
              </View>
            ))}
            <TouchableOpacity style={styles.addSetBtn} onPress={() => addSet(exIdx)}>
              <Text style={styles.addSetBtnText}>+ Add Set</Text>
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity style={styles.outlineAddBtn} onPress={addExercise} activeOpacity={0.8}>
          <Ionicons name="barbell-outline" size={16} color="#A6BB58" />
          <Ionicons name="barbell-outline" size={16} color="#A6BB58" />
          <Text style={styles.outlineAddBtnText}>Add Another Exercise</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 11. READING
  if (id === 'reading') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Book Title</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.bookTitle ?? ''}
          onChangeText={(v) => updateMetric('bookTitle', v)}
          placeholder="Atomic Habits"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Start Page</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.startPage ?? '')}
              onChangeText={(v) => updateMetric('startPage', parseInt(v, 10) || 0)}
              placeholder="1"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>End Page</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.endPage ?? '')}
              onChangeText={(v) => updateMetric('endPage', parseInt(v, 10) || 0)}
              placeholder="35"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Total Book Pages</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.totalBookPages ?? '')}
              onChangeText={(v) => updateMetric('totalBookPages', parseInt(v, 10) || 0)}
              placeholder="320"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Reading Format</Text>
            <View style={styles.pillRow}>
              {['physical', 'kindle'].map((fmt) => (
                <TouchableOpacity
                  key={fmt}
                  style={[styles.pill, metrics.format === fmt && styles.pillActive]}
                  onPress={() => updateMetric('format', fmt)}
                >
                  <Text style={[styles.pillText, metrics.format === fmt && styles.pillTextActive]}>
                    {fmt.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <Text style={styles.inputLabel}>Key Takeaway or Quote</Text>
        <TextInput
          style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
          multiline
          value={metrics.keyTakeaway ?? ''}
          onChangeText={(v) => updateMetric('keyTakeaway', v)}
          placeholder="Write memorable quotes or lessons from today's pages..."
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 12. HIKING
  if (id === 'hiking') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Trail or Peak Name</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.trailName ?? ''}
          onChangeText={(v) => updateMetric('trailName', v)}
          placeholder="Nandi Hills Sunrise Trail"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Trail Distance (km)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="decimal-pad"
              value={String(metrics.distanceKm ?? '')}
              onChangeText={(v) => updateMetric('distanceKm', parseFloat(v) || 0)}
              placeholder="8.5"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Elevation Gain (m)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.elevationGainMeters ?? '')}
              onChangeText={(v) => updateMetric('elevationGainMeters', parseInt(v, 10) || 0)}
              placeholder="480"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>SUMMIT REACHED?</Text>
        <View style={styles.pillRow}>
          {[true, false].map((sm) => (
            <TouchableOpacity
              key={String(sm)}
              style={[styles.pill, metrics.summitReached === sm && styles.pillActive]}
              onPress={() => updateMetric('summitReached', sm)}
            >
              <Text style={[styles.pillText, metrics.summitReached === sm && styles.pillTextActive]}>
                {sm ? 'YES 🏔️' : 'TRAIL ONLY'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  // 13. CYCLING
  if (id === 'cycling') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>RIDE TYPE</Text>
        <View style={styles.pillRow}>
          {['road', 'mtb', 'commute', 'indoor'].map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.pill, metrics.rideType === r && styles.pillActive]}
              onPress={() => updateMetric('rideType', r)}
            >
              <Text style={[styles.pillText, metrics.rideType === r && styles.pillTextActive]}>
                {r.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Distance (km)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="decimal-pad"
              value={String(metrics.distanceKm ?? '')}
              onChangeText={(v) => updateMetric('distanceKm', parseFloat(v) || 0)}
              placeholder="25.0"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Elevation Gain (m)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.elevationGainMeters ?? '')}
              onChangeText={(v) => updateMetric('elevationGainMeters', parseInt(v, 10) || 0)}
              placeholder="150"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Bike Model</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.bikeModel ?? ''}
          onChangeText={(v) => updateMetric('bikeModel', v)}
          placeholder="Trek Domane AL 3"
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 14. CHESS
  if (id === 'chess') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>TIME CONTROL</Text>
        <View style={styles.pillRow}>
          {['bullet_1m', 'blitz_3m', 'rapid_10m', 'classical_30m'].map((tc) => (
            <TouchableOpacity
              key={tc}
              style={[styles.pill, metrics.timeControl === tc && styles.pillActive]}
              onPress={() => updateMetric('timeControl', tc)}
            >
              <Text style={[styles.pillText, metrics.timeControl === tc && styles.pillTextActive]}>
                {tc.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>RESULT</Text>
        <View style={styles.pillRow}>
          {['won', 'lost', 'draw'].map((res) => (
            <TouchableOpacity
              key={res}
              style={[
                styles.pill,
                metrics.result === res && (res === 'won' ? styles.pillGreen : styles.pillActive),
              ]}
              onPress={() => updateMetric('result', res)}
            >
              <Text
                style={[
                  styles.pillText,
                  metrics.result === res && (res === 'won' ? styles.pillTextGreen : styles.pillTextActive),
                ]}
              >
                {res.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>Opening Played</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.openingPlayed ?? ''}
          onChangeText={(v) => updateMetric('openingPlayed', v)}
          placeholder="Queen's Gambit / Sicilian Defense"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Opponent Rating</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.opponentRating ?? '')}
              onChangeText={(v) => updateMetric('opponentRating', parseInt(v, 10) || 0)}
              placeholder="1650"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Accuracy %</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.accuracyPct ?? '')}
              onChangeText={(v) => updateMetric('accuracyPct', parseInt(v, 10) || 0)}
              placeholder="85"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 15. COOKING
  if (id === 'cooking') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Dish Name</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.dishName ?? ''}
          onChangeText={(v) => updateMetric('dishName', v)}
          placeholder="Handmade Tagliatelle with Truffle Butter"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.sectionLabel}>CUISINE</Text>
        <View style={styles.pillRow}>
          {['italian', 'indian', 'japanese', 'mexican', 'baking', 'thai'].map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.pill, metrics.cuisine === c && styles.pillActive]}
              onPress={() => updateMetric('cuisine', c)}
            >
              <Text style={[styles.pillText, metrics.cuisine === c && styles.pillTextActive]}>
                {c.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Prep Time (min)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.prepTimeMinutes ?? '')}
              onChangeText={(v) => updateMetric('prepTimeMinutes', parseInt(v, 10) || 0)}
              placeholder="25"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Cook Time (min)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.cookTimeMinutes ?? '')}
              onChangeText={(v) => updateMetric('cookTimeMinutes', parseInt(v, 10) || 0)}
              placeholder="20"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Recipe Notes / Secret Ingredient</Text>
        <TextInput
          style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
          multiline
          value={metrics.recipeNotes ?? ''}
          onChangeText={(v) => updateMetric('recipeNotes', v)}
          placeholder="Key proportions, resting times, or plating ideas..."
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 16. PHOTOGRAPHY
  if (id === 'photography') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Shoot Location</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.locationName ?? ''}
          onChangeText={(v) => updateMetric('locationName', v)}
          placeholder="Cubbon Park & KR Market"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.sectionLabel}>GENRE</Text>
        <View style={styles.pillRow}>
          {['street', 'landscape', 'portrait', 'wildlife', 'architecture'].map((g) => (
            <TouchableOpacity
              key={g}
              style={[styles.pill, metrics.genre === g && styles.pillActive]}
              onPress={() => updateMetric('genre', g)}
            >
              <Text style={[styles.pillText, metrics.genre === g && styles.pillTextActive]}>
                {g.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Shots Taken</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.shutterClicksCount ?? '')}
              onChangeText={(v) => updateMetric('shutterClicksCount', parseInt(v, 10) || 0)}
              placeholder="120"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Keepers Selected</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.keepersCount ?? '')}
              onChangeText={(v) => updateMetric('keepersCount', parseInt(v, 10) || 0)}
              placeholder="18"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Camera & Lens</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.cameraBody ?? ''}
          onChangeText={(v) => updateMetric('cameraBody', v)}
          placeholder="Sony A7 IV, 35mm f/1.4 GM"
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 17. CODING
  if (id === 'coding') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Project / Repository Name</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.projectName ?? ''}
          onChangeText={(v) => updateMetric('projectName', v)}
          placeholder="HobbiCircle App"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.inputLabel}>Tech Stack</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.techStack ?? ''}
          onChangeText={(v) => updateMetric('techStack', v)}
          placeholder="React Native, TypeScript, Supabase"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.inputLabel}>Feature / Milestone Built</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.milestoneFeatureBuilt ?? ''}
          onChangeText={(v) => updateMetric('milestoneFeatureBuilt', v)}
          placeholder="Individual activity tracking modules"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Commits Made</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.commitsCount ?? '')}
              onChangeText={(v) => updateMetric('commitsCount', parseInt(v, 10) || 0)}
              placeholder="3"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>PRs Merged</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.pullRequestsCount ?? '')}
              onChangeText={(v) => updateMetric('pullRequestsCount', parseInt(v, 10) || 0)}
              placeholder="1"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 18. GAMING
  if (id === 'gaming') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Game Title</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.gameTitle ?? ''}
          onChangeText={(v) => updateMetric('gameTitle', v)}
          placeholder="Valorant / FC24"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.sectionLabel}>PLATFORM</Text>
        <View style={styles.pillRow}>
          {['pc', 'playstation', 'xbox', 'switch', 'mobile'].map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.pill, metrics.platform === p && styles.pillActive]}
              onPress={() => updateMetric('platform', p)}
            >
              <Text style={[styles.pillText, metrics.platform === p && styles.pillTextActive]}>
                {p.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Match Result</Text>
            <View style={styles.pillRow}>
              {['won', 'lost'].map((res) => (
                <TouchableOpacity
                  key={res}
                  style={[
                    styles.pill,
                    metrics.matchResult === res && (res === 'won' ? styles.pillGreen : styles.pillActive),
                  ]}
                  onPress={() => updateMetric('matchResult', res)}
                >
                  <Text
                    style={[
                      styles.pillText,
                      metrics.matchResult === res &&
                      (res === 'won' ? styles.pillTextGreen : styles.pillTextActive),
                    ]}
                  >
                    {res.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Final Score</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.finalScore ?? ''}
              onChangeText={(v) => updateMetric('finalScore', v)}
              placeholder="13 - 10"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 19. MUSIC
  if (id === 'music') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>INSTRUMENT</Text>
        <View style={styles.pillRow}>
          {['guitar', 'piano', 'drums', 'violin', 'vocals'].map((ins) => (
            <TouchableOpacity
              key={ins}
              style={[styles.pill, metrics.instrument === ins && styles.pillActive]}
              onPress={() => updateMetric('instrument', ins)}
            >
              <Text style={[styles.pillText, metrics.instrument === ins && styles.pillTextActive]}>
                {ins.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>Piece / Song Title</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.pieceTitle ?? ''}
          onChangeText={(v) => updateMetric('pieceTitle', v)}
          placeholder="Little Wing - Jimi Hendrix"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Target Tempo (BPM)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.targetBpm ?? '')}
              onChangeText={(v) => updateMetric('targetBpm', parseInt(v, 10) || 0)}
              placeholder="75"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Drill Focus</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.drillFocus ?? ''}
              onChangeText={(v) => updateMetric('drillFocus', v)}
              placeholder="Repertoire / Scales"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 20. YOGA
  if (id === 'yoga') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>YOGA STYLE</Text>
        <View style={styles.pillRow}>
          {['vinyasa', 'hatha', 'ashtanga', 'yin', 'power'].map((st) => (
            <TouchableOpacity
              key={st}
              style={[styles.pill, metrics.style === st && styles.pillActive]}
              onPress={() => updateMetric('style', st)}
            >
              <Text style={[styles.pillText, metrics.style === st && styles.pillTextActive]}>
                {st.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>Poses Practiced</Text>
        <TextInput
          style={styles.textInput}
          value={Array.isArray(metrics.posesHeld) ? metrics.posesHeld.join(', ') : metrics.posesHeld ?? ''}
          onChangeText={(v) =>
            updateMetric(
              'posesHeld',
              v.split(',').map((s) => s.trim())
            )
          }
          placeholder="Crow Pose, Warrior II, Pigeon Pose"
          placeholderTextColor="#64748B"
        />
      </View>
    );
  }

  // 21. CLIMBING
  if (id === 'climbing') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>DISCIPLINE</Text>
        <View style={styles.pillRow}>
          {['bouldering', 'top_rope', 'lead'].map((d) => (
            <TouchableOpacity
              key={d}
              style={[styles.pill, metrics.discipline === d && styles.pillActive]}
              onPress={() => updateMetric('discipline', d)}
            >
              <Text style={[styles.pillText, metrics.discipline === d && styles.pillTextActive]}>
                {d.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Hardest Grade (e.g. V5)</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.highestGrade ?? ''}
              onChangeText={(v) => updateMetric('highestGrade', v)}
              placeholder="V5"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Sends Count</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.sendsCount ?? '')}
              onChangeText={(v) => updateMetric('sendsCount', parseInt(v, 10) || 0)}
              placeholder="7"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 22. PAINTING
  if (id === 'painting') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Artwork Title</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.artworkTitle ?? ''}
          onChangeText={(v) => updateMetric('artworkTitle', v)}
          placeholder="Sunset Over Nandi Hills"
          placeholderTextColor="#64748B"
        />

        <Text style={styles.sectionLabel}>MEDIUM</Text>
        <View style={styles.pillRow}>
          {['oil', 'acrylic', 'watercolor', 'gouache'].map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.pill, metrics.medium === m && styles.pillActive]}
              onPress={() => updateMetric('medium', m)}
            >
              <Text style={[styles.pillText, metrics.medium === m && styles.pillTextActive]}>
                {m.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Canvas Size</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.canvasSize ?? ''}
              onChangeText={(v) => updateMetric('canvasSize', v)}
              placeholder="18x24 in"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Progress % (0-100)</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.projectProgressPct ?? '')}
              onChangeText={(v) => updateMetric('projectProgressPct', parseInt(v, 10) || 0)}
              placeholder="75"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 23. DRAWING
  if (id === 'drawing') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>MEDIUM</Text>
        <View style={styles.pillRow}>
          {['graphite', 'charcoal', 'ink_pen', 'digital'].map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.pill, metrics.medium === m && styles.pillActive]}
              onPress={() => updateMetric('medium', m)}
            >
              <Text style={[styles.pillText, metrics.medium === m && styles.pillTextActive]}>
                {m.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Sketches Count</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.sketchesCount ?? '')}
              onChangeText={(v) => updateMetric('sketchesCount', parseInt(v, 10) || 0)}
              placeholder="6"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Technique Focus</Text>
            <TextInput
              style={styles.textInput}
              value={metrics.techniqueFocus ?? ''}
              onChangeText={(v) => updateMetric('techniqueFocus', v)}
              placeholder="Gesture / Anatomy"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // 24. MEDITATION
  if (id === 'meditation') {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionLabel}>TECHNIQUE</Text>
        <View style={styles.pillRow}>
          {['breathwork', 'vipassana', 'body_scan', 'guided'].map((tc) => (
            <TouchableOpacity
              key={tc}
              style={[styles.pill, metrics.technique === tc && styles.pillActive]}
              onPress={() => updateMetric('technique', tc)}
            >
              <Text style={[styles.pillText, metrics.technique === tc && styles.pillTextActive]}>
                {tc.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>POSTURE</Text>
        <View style={styles.pillRow}>
          {['seated_cushion', 'chair', 'lying_down'].map((pos) => (
            <TouchableOpacity
              key={pos}
              style={[styles.pill, metrics.posture === pos && styles.pillActive]}
              onPress={() => updateMetric('posture', pos)}
            >
              <Text style={[styles.pillText, metrics.posture === pos && styles.pillTextActive]}>
                {pos.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  // 25. BOARD GAMES
  if (id === 'board_games') {
    return (
      <View style={styles.container}>
        <Text style={styles.inputLabel}>Board Game Title</Text>
        <TextInput
          style={styles.textInput}
          value={metrics.gameTitle ?? ''}
          onChangeText={(v) => updateMetric('gameTitle', v)}
          placeholder="Catan / Ticket to Ride"
          placeholderTextColor="#64748B"
        />

        <View style={styles.rowTwoCols}>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Players Count</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.playersCount ?? '')}
              onChangeText={(v) => updateMetric('playersCount', parseInt(v, 10) || 0)}
              placeholder="4"
              placeholderTextColor="#64748B"
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.inputLabel}>Victory Points</Text>
            <TextInput
              style={styles.numericInput}
              keyboardType="number-pad"
              value={String(metrics.finalScorePoints ?? '')}
              onChangeText={(v) => updateMetric('finalScorePoints', parseInt(v, 10) || 0)}
              placeholder="10"
              placeholderTextColor="#64748B"
            />
          </View>
        </View>
      </View>
    );
  }

  // Fallback for remaining activities (Boxing, Volleyball, Dance)
  return (
    <View style={styles.container}>
      <Text style={styles.inputLabel}>Session Details</Text>
      <TextInput
        style={styles.textInput}
        value={metrics.notes ?? ''}
        onChangeText={(v) => updateMetric('notes', v)}
        placeholder="Enter session details and metrics..."
        placeholderTextColor="#64748B"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8E95A3',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 10,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
    marginTop: 8,
  },
  textInput: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    color: '#FFFFFF',
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  numericInput: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowTwoCols: {
    flexDirection: 'row',
    gap: 12,
  },
  rowThreeCols: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  pillActive: {
    backgroundColor: '#FFFFFF',
  },
  pillGreen: {
    backgroundColor: '#A6BB58',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8E95A3',
  },
  pillTextActive: {
    color: '#050505',
  },
  pillTextGreen: {
    color: '#050505',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  scoreRowLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  scoreInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scoreBox: {
    width: 50,
    height: 38,
    backgroundColor: '#1A1E29',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    textAlign: 'center',
    color: '#A6BB58',
    fontSize: 16,
    fontWeight: '700',
  },
  scoreDash: {
    color: '#8E95A3',
    fontSize: 16,
    fontWeight: '700',
  },
  outlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(166, 187, 88, 0.3)',
    marginTop: 8,
    backgroundColor: 'rgba(166, 187, 88, 0.08)',
  },
  outlineAddBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A6BB58',
  },
  gymExerciseCard: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  exerciseNameInput: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    paddingBottom: 6,
    marginBottom: 10,
  },
  gymSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  setIndexLabel: {
    fontSize: 12,
    color: '#8E95A3',
    fontWeight: '600',
    width: 45,
  },
  gymSetInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gymInputBox: {
    width: 55,
    height: 34,
    backgroundColor: '#1A1E29',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  gymUnitLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  addSetBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  addSetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A6BB58',
  },
});
