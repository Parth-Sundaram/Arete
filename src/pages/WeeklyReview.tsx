const weeklyHabits = [
  {
    label: 'Sleep Goal Hit',
    value: '6 / 7 days',
  },
  {
    label: 'Workout Sessions',
    value: '5 completed',
  },
  {
    label: 'Cooked Meals',
    value: '8 meals',
  },
]

const nutritionStats = [
  {
    label: 'Calories',
    value: '2,180 avg',
  },
  {
    label: 'Protein',
    value: '148g avg',
  },
  {
    label: 'Water',
    value: '2.7L avg',
  },
  {
    label: 'Mood',
    value: '7.9 / 10',
  },
]

const reflections = [
  'Stayed consistent with workouts despite a busy week.',
  'Energy levels improved on higher sleep days.',
  'Cooking at home reduced unnecessary spending.',
]

export default function WeeklyReview() {
  return (
    <div className="min-h-screen px-4 py-6 pb-24">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Weekly Review</h1>

        <p className="text-sm opacity-70">
          Reflect on your habits, recovery, nutrition, and overall momentum.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {weeklyHabits.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'rgba(255,255,255,0.03)',
              borderColor: 'rgba(255,255,255,0.08)',
            }}
          >
            <p className="text-sm opacity-70 mb-2">{item.label}</p>

            <h2 className="text-2xl font-bold">{item.value}</h2>
          </div>
        ))}
      </section>

      <section className="mb-8">
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'rgba(255,255,255,0.03)',
            borderColor: 'rgba(255,255,255,0.08)',
          }}
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold mb-1">Weekly Trend Snapshot</h2>

              <p className="text-sm opacity-70">
                Placeholder analytics until live tracking integration is added.
              </p>
            </div>
          </div>

          <div className="flex items-end gap-3 h-44">
            {[55, 70, 68, 84, 76, 92, 80].map((value, index) => (
              <div key={index} className="flex-1 flex flex-col items-center">
                <div
                  className="w-full rounded-xl"
                  style={{
                    height: `${value}%`,
                    background: 'linear-gradient(to top, #34d399, #60a5fa)',
                    minHeight: 30,
                  }}
                />

                <span className="text-xs opacity-60 mt-2">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Average Nutrition & Recovery</h2>

        <div className="grid grid-cols-2 gap-4">
          {nutritionStats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'rgba(255,255,255,0.03)',
                borderColor: 'rgba(255,255,255,0.08)',
              }}
            >
              <p className="text-sm opacity-70 mb-2">{stat.label}</p>

              <h3 className="text-xl font-bold">{stat.value}</h3>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'rgba(255,255,255,0.03)',
            borderColor: 'rgba(255,255,255,0.08)',
          }}
        >
          <h2 className="text-xl font-semibold mb-4">Wins This Week</h2>

          <div className="space-y-3">
            {reflections.map((item, index) => (
              <div
                key={index}
                className="rounded-xl p-4 bg-white/5 border border-white/5"
              >
                <p className="text-sm leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'rgba(255,255,255,0.03)',
            borderColor: 'rgba(255,255,255,0.08)',
          }}
        >
          <h2 className="text-xl font-semibold mb-3">Reflection Notes</h2>

          <textarea
            placeholder="Write a quick reflection about your week..."
            className="w-full min-h-[140px] rounded-xl p-4 bg-white/5 border border-white/10 outline-none resize-none"
          />

          <p className="text-xs opacity-50 mt-3">
            Journaling sync and saved reflections coming soon.
          </p>
        </div>
      </section>
    </div>
  )
}
