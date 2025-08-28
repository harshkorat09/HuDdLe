import { useForm } from 'react-hook-form'

export default function Filters({ defaultValues = {}, onChange }) {
  const { register, handleSubmit, reset } = useForm({ defaultValues })

  return (
    <form
      onSubmit={handleSubmit(onChange)}
      className="card-p grid gap-4 md:grid-cols-[1fr,1fr,1fr,1fr,auto,auto] items-end"
    >
      {/* Date */}
      <div className="space-y-1">
        <label className="label">Date</label>
        <input
          type="date"
          className="input"
          {...register('date')}
          min={new Date().toISOString().split('T')[0]} // Minimum date is today
        />
      </div>

      {/* Category */}
      <div className="space-y-1">
        <label className="label">Category</label>
        <select className="select" {...register('category')}>
          <option value="">All</option>
          <option value="Technical">Technical</option>
          <option value="Cultural">Cultural</option>
          <option value="Environmental">Environmental</option>
          <option value="Financial">Financial</option>
        </select>
      </div>

      {/* Mode */}
      <div className="space-y-1">
        <label className="label">Mode</label>
        <select className="select" {...register('mode')}>
          <option value="">Any</option>
          <option value="Online">Online</option>
          <option value="Offline">Offline</option>
          <option value="Hybrid">Hybrid</option>
        </select>
      </div>

      {/* Distance (custom filtering in parent, not Firestore directly) */}
      <div className="space-y-1">
        <label className="label">Distance (km)</label>
        <input
          type="number"
          placeholder="50"
          className="input"
          {...register('distance')}
        />
      </div>

      {/* Buttons */}
      <button type="submit" className="btn-primary">Apply</button>
      <button
        type="button"
        onClick={() => {
          reset({})
          onChange({})
        }}
        className="btn-secondary"
      >
        Reset
      </button>
    </form>
  )
}
